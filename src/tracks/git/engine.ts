import type { ExecuteResult, TrackEngine } from '../../core/types';
import {
  gitAdd,
  gitCommit,
  gitDiff,
  gitInit,
  gitLog,
  gitRestore,
  gitStatus,
} from './basicCommands';
import { gitBranch, gitCheckout, gitMerge, gitSwitch } from './branchCommands';
import { gitCherryPick, gitRebase, gitReset } from './historyCommands';
import { parseCommand } from './parser';
import { createInitialRepoState } from './refs';
import { executeShellCommand, hasOwnFile, normalizePath } from './shell';
import type { GitState } from './types';

const SHELL_COMMANDS = ['ls', 'touch', 'echo', 'cat', 'rm', 'pwd', 'clear', 'help', 'git'];
const GIT_SUBCOMMANDS = [
  'init',
  'status',
  'add',
  'restore',
  'diff',
  'commit',
  'log',
  'branch',
  'checkout',
  'switch',
  'merge',
  'rebase',
  'reset',
  'cherry-pick',
];

function executeGitCommand(state: GitState, args: string[]): ExecuteResult<GitState> {
  const [sub, ...rest] = args;
  if (!sub) {
    return {
      nextState: state,
      output: {
        lines: [{ text: 'usage: git <command> [<args>]  (type "help" for supported commands)', kind: 'info' }],
        exitCode: 0,
      },
      mutatesState: false,
    };
  }

  switch (sub) {
    case 'init':
      return gitInit(state);
    case 'status':
      return gitStatus(state);
    case 'add':
      return gitAdd(state, rest);
    case 'restore':
      return gitRestore(state, rest);
    case 'diff':
      return gitDiff(state, rest);
    case 'commit':
      return gitCommit(state, rest);
    case 'log':
      return gitLog(state, rest);
    case 'branch':
      return gitBranch(state, rest);
    case 'checkout':
      return gitCheckout(state, rest);
    case 'switch':
      return gitSwitch(state, rest);
    case 'merge':
      return gitMerge(state, rest);
    case 'rebase':
      return gitRebase(state, rest);
    case 'reset':
      return gitReset(state, rest);
    case 'cherry-pick':
      return gitCherryPick(state, rest);
    default:
      return {
        nextState: state,
        output: {
          lines: [
            {
              text: `git: '${sub}' is not a git command. See 'help' for supported commands.`,
              kind: 'stderr',
            },
          ],
          exitCode: 1,
        },
        mutatesState: false,
      };
  }
}

export const gitEngine: TrackEngine<GitState> = {
  createSandboxState(): GitState {
    let s = createInitialRepoState(
      {
        'README.md': '# GitPlay Sandbox\nLuyện tập các câu lệnh Git trực quan.',
      },
      'chore: initial commit'
    );
    s = {
      ...s,
      workingDir: {
        ...s.workingDir,
        'index.html': '<h1>Hello GitPlay</h1>',
      },
    };
    s = gitAdd(s, ['index.html']).nextState;
    s = gitCommit(s, ['-m', 'feat: add index.html']).nextState;
    return s;
  },

  execute(state: GitState, rawInput: string): ExecuteResult<GitState> {
    const parsed = parseCommand(rawInput);
    if (!parsed.ok) {
      return {
        nextState: state,
        output: { lines: [{ text: parsed.error, kind: 'stderr' }], exitCode: 1 },
        mutatesState: false,
      };
    }
    if (!parsed.command) {
      return {
        nextState: state,
        output: { lines: [], exitCode: 0 },
        mutatesState: false,
      };
    }

    const [cmd, ...args] = parsed.command.argv;
    const shellRes = executeShellCommand(state, parsed.command);
    let result: ExecuteResult<GitState>;
    if (shellRes) {
      result = shellRes;
    } else if (cmd === 'git') {
      result = executeGitCommand(state, args);
    } else {
      return {
        nextState: state,
        output: {
          lines: [
            {
              text: `sh: command not found: ${cmd} (type "help" for available commands)`,
              kind: 'stderr',
            },
          ],
          exitCode: 127,
        },
        mutatesState: false,
      };
    }

    // Apply stdout redirection for non-echo commands (echo already handles its own redirect in shell.ts)
    if (parsed.command.redirect && cmd !== 'echo' && result.output.exitCode === 0) {
      const norm = normalizePath(parsed.command.redirect.target);
      if (!norm.ok) {
        return {
          nextState: state,
          output: { lines: [{ text: `${cmd}: ${norm.error}`, kind: 'stderr' }], exitCode: 1 },
          mutatesState: false,
        };
      }
      const captured = result.output.lines.map((l) => l.text).join('\n');
      const baseWorking = result.nextState.workingDir;
      const existing = hasOwnFile(baseWorking, norm.path) ? baseWorking[norm.path] : undefined;
      const nextContent =
        parsed.command.redirect.mode === 'append' && existing !== undefined && existing.length > 0
          ? `${existing}\n${captured}`
          : captured;
      return {
        nextState: {
          ...result.nextState,
          workingDir: { ...baseWorking, [norm.path]: nextContent },
        },
        output: { lines: [], exitCode: 0 },
        mutatesState: true,
      };
    }

    return result;
  },

  getPrompt(state: GitState): string {
    if (!state.initialized) return '~/repo $';
    if (state.head.type === 'branch') {
      return `~/repo (${state.head.name}) $`;
    }
    return `~/repo (detached@${state.head.commitId.slice(0, 7)}) $`;
  },

  getCompletions(state: GitState, input: string): string[] {
    const endsWithSpace = /\s$/.test(input);
    const parts = input.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
      return SHELL_COMMANDS;
    }

    if (parts.length === 1 && !endsWithSpace) {
      return SHELL_COMMANDS.filter((c) => c.startsWith(parts[0]));
    }

    const cmd = parts[0];
    if (cmd === 'git') {
      if (parts.length === 1 && endsWithSpace) {
        return GIT_SUBCOMMANDS.map((sub) => `git ${sub}`);
      }
      if (parts.length === 2 && !endsWithSpace) {
        return GIT_SUBCOMMANDS.filter((sub) => sub.startsWith(parts[1])).map(
          (sub) => `git ${sub}`
        );
      }

      const sub = parts[1];
      const prefix = endsWithSpace ? '' : parts[parts.length - 1];
      const headTokens = endsWithSpace ? parts : parts.slice(0, -1);
      const headStr = headTokens.join(' ');

      if (['checkout', 'switch', 'merge', 'rebase', 'branch', 'reset'].includes(sub)) {
        const candidates = [...Object.keys(state.branches).sort(), 'HEAD', 'HEAD~1'];
        return candidates
          .filter((b) => b.startsWith(prefix))
          .map((b) => `${headStr} ${b}`);
      }

      if (['add', 'restore'].includes(sub)) {
        const files = Array.from(
          new Set([...Object.keys(state.workingDir), ...Object.keys(state.stagingArea)])
        ).sort();
        return files.filter((f) => f.startsWith(prefix)).map((f) => `${headStr} ${f}`);
      }

      if (sub === 'cherry-pick') {
        return state.commitOrder
          .filter((id) => id.startsWith(prefix))
          .map((id) => `${headStr} ${id}`);
      }
      return [];
    }

    if (['cat', 'rm', 'touch'].includes(cmd)) {
      const prefix = endsWithSpace ? '' : parts[parts.length - 1];
      const headTokens = endsWithSpace ? parts : parts.slice(0, -1);
      const headStr = headTokens.join(' ');
      return Object.keys(state.workingDir)
        .sort()
        .filter((f) => f.startsWith(prefix))
        .map((f) => `${headStr} ${f}`);
    }

    return [];
  },
};
