import type { ExecuteResult, TerminalLine } from '../../core/types';
import type { ParsedCommand } from './parser';
import type { GitState } from './types';

export function hasOwnFile(map: Record<string, string>, file: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, file);
}

export function normalizePath(
  rawPath: string
): { ok: true; path: string } | { ok: false; error: string } {
  const cleaned = rawPath.trim().replace(/\\/g, '/');
  if (!cleaned) {
    return { ok: false, error: 'Invalid path: empty filename' };
  }
  if (cleaned.startsWith('/')) {
    return { ok: false, error: `Invalid path '${rawPath}': absolute paths are not allowed` };
  }
  const stripped = cleaned.replace(/\/+$/, '');
  if (!stripped || stripped === '.') {
    return { ok: false, error: `Invalid path '${rawPath}'` };
  }
  const rawSegments = stripped.split('/');
  const normalized: string[] = [];
  for (const seg of rawSegments) {
    if (seg === '' || seg === '..') {
      return { ok: false, error: `Invalid path '${rawPath}': path traversal is not allowed` };
    }
    if (seg === '.') continue;
    normalized.push(seg);
  }
  if (normalized.length === 0) {
    return { ok: false, error: `Invalid path '${rawPath}'` };
  }
  return { ok: true, path: normalized.join('/') };
}

function errResult(state: GitState, message: string): ExecuteResult<GitState> {
  return {
    nextState: state,
    output: { lines: [{ text: message, kind: 'stderr' }], exitCode: 1 },
    mutatesState: false,
  };
}

function okResult(
  nextState: GitState,
  lines: TerminalLine[],
  mutatesState = false,
  clearScreen?: boolean
): ExecuteResult<GitState> {
  return {
    nextState,
    output: clearScreen ? { lines, exitCode: 0, clearScreen: true } : { lines, exitCode: 0 },
    mutatesState,
  };
}

const HELP_LINES: TerminalLine[] = [
  { text: 'Shell commands:', kind: 'info' },
  { text: '  ls | pwd | clear | help', kind: 'stdout' },
  { text: '  touch <file...> | echo "<text>" [>|>> <file>] | cat <file> | rm <file...>', kind: 'stdout' },
  { text: 'Git commands:', kind: 'info' },
  { text: '  git init | git status | git add <file|.> | git restore [--staged] <file> | git diff [--staged]', kind: 'stdout' },
  { text: '  git commit -m "<msg>" | git log [--oneline]', kind: 'stdout' },
  { text: '  git branch [name|-d name] | git checkout [-b] <target> | git switch [-c] <branch>', kind: 'stdout' },
  { text: '  git merge <branch> | git rebase <branch> | git reset [--soft|--mixed|--hard] <target> | git cherry-pick <hash>', kind: 'stdout' },
];

export function executeShellCommand(
  state: GitState,
  parsed: ParsedCommand
): ExecuteResult<GitState> | null {
  const [cmd, ...args] = parsed.argv;

  switch (cmd) {
    case 'pwd':
      return okResult(state, [{ text: '/workspace/repo', kind: 'stdout' }]);

    case 'clear':
      return okResult(state, [], false, true);

    case 'help':
      return okResult(state, HELP_LINES);

    case 'ls': {
      const files = Object.keys(state.workingDir).sort();
      if (files.length === 0) {
        return okResult(state, [{ text: '(empty directory)', kind: 'info' }]);
      }
      return okResult(state, [{ text: files.join('  '), kind: 'stdout' }]);
    }

    case 'touch': {
      if (args.length === 0) {
        return errResult(state, 'touch: missing file operand');
      }
      const nextWorking = { ...state.workingDir };
      let changed = false;
      for (const raw of args) {
        const norm = normalizePath(raw);
        if (!norm.ok) return errResult(state, `touch: ${norm.error}`);
        if (!hasOwnFile(nextWorking, norm.path)) {
          nextWorking[norm.path] = '';
          changed = true;
        }
      }
      return okResult(changed ? { ...state, workingDir: nextWorking } : state, [], changed);
    }

    case 'echo': {
      const content = args.join(' ');
      if (!parsed.redirect) {
        return okResult(state, [{ text: content, kind: 'stdout' }]);
      }
      const norm = normalizePath(parsed.redirect.target);
      if (!norm.ok) return errResult(state, `echo: ${norm.error}`);
      const existing = hasOwnFile(state.workingDir, norm.path)
        ? state.workingDir[norm.path]
        : undefined;
      const nextContent =
        parsed.redirect.mode === 'append' && existing !== undefined && existing.length > 0
          ? `${existing}\n${content}`
          : content;
      return okResult(
        {
          ...state,
          workingDir: { ...state.workingDir, [norm.path]: nextContent },
        },
        [],
        true
      );
    }

    case 'cat': {
      if (args.length === 0) {
        return errResult(state, 'cat: missing file operand');
      }
      const lines: TerminalLine[] = [];
      for (const raw of args) {
        const norm = normalizePath(raw);
        if (!norm.ok) return errResult(state, `cat: ${norm.error}`);
        if (!hasOwnFile(state.workingDir, norm.path)) {
          return errResult(state, `cat: ${norm.path}: No such file or directory`);
        }
        const fileLines = state.workingDir[norm.path].split('\n');
        for (const l of fileLines) {
          lines.push({ text: l, kind: 'stdout' });
        }
      }
      return okResult(state, lines);
    }

    case 'rm': {
      if (args.length === 0) {
        return errResult(state, 'rm: missing operand');
      }
      const nextWorking = { ...state.workingDir };
      for (const raw of args) {
        const norm = normalizePath(raw);
        if (!norm.ok) return errResult(state, `rm: ${norm.error}`);
        if (!hasOwnFile(nextWorking, norm.path)) {
          return errResult(state, `rm: cannot remove '${norm.path}': No such file or directory`);
        }
        delete nextWorking[norm.path];
      }
      return okResult({ ...state, workingDir: nextWorking }, [], true);
    }

    default:
      return null;
  }
}
