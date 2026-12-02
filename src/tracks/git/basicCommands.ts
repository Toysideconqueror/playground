import type { ExecuteResult, TerminalLine } from '../../core/types';
import {
  computeWorkingStatus,
  formatLineDiff,
  getHeadCommitId,
  getHeadTree,
  hashCommit,
} from './refs';
import { hasOwnFile, normalizePath } from './shell';
import type { FileMap, GitCommit, GitState } from './types';

function sameFileMap(a: FileMap, b: FileMap): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => hasOwnFile(b, k) && a[k] === b[k]);
}

function fail(state: GitState, text: string): ExecuteResult<GitState> {
  return {
    nextState: state,
    output: { lines: [{ text, kind: 'stderr' }], exitCode: 1 },
    mutatesState: false,
  };
}

function requireRepo(state: GitState): ExecuteResult<GitState> | null {
  if (!state.initialized) {
    return fail(state, 'fatal: not a git repository (or any of the parent directories): .git');
  }
  return null;
}

export function gitInit(state: GitState): ExecuteResult<GitState> {
  if (state.initialized) {
    return {
      nextState: state,
      output: {
        lines: [{ text: 'Reinitialized existing Git repository in /workspace/repo/.git/', kind: 'info' }],
        exitCode: 0,
      },
      mutatesState: false,
    };
  }
  return {
    nextState: {
      ...state,
      initialized: true,
      head: { type: 'branch', name: 'main' },
    },
    output: {
      lines: [{ text: 'Initialized empty Git repository in /workspace/repo/.git/', kind: 'success' }],
      exitCode: 0,
    },
    mutatesState: true,
  };
}

export function gitStatus(state: GitState): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  const lines: TerminalLine[] = [];
  if (state.head.type === 'branch') {
    lines.push({ text: `On branch ${state.head.name}`, kind: 'stdout' });
    if (!state.branches[state.head.name]) {
      lines.push({ text: 'No commits yet', kind: 'info' });
    }
  } else {
    lines.push({ text: `HEAD detached at ${state.head.commitId}`, kind: 'info' });
  }

  const status = computeWorkingStatus(state);

  if (state.mergeState) {
    if (status.conflicted.length > 0) {
      lines.push({ text: 'You have unmerged paths.', kind: 'stderr' });
      lines.push({ text: '  (fix conflicts and run "git add <file>" then "git commit -m ...")', kind: 'info' });
      for (const f of status.conflicted) {
        lines.push({ text: `        both modified:   ${f}`, kind: 'stderr' });
      }
    } else {
      lines.push({ text: 'All conflicts fixed but you are still merging.', kind: 'info' });
      lines.push({ text: '  (use "git commit -m ..." to conclude merge)', kind: 'info' });
    }
  }

  if (status.staged.length > 0) {
    lines.push({ text: 'Changes to be committed:', kind: 'stdout' });
    for (const item of status.staged) {
      const label =
        item.kind === 'new'
          ? 'new file:  '
          : item.kind === 'deleted'
            ? 'deleted:   '
            : 'modified:  ';
      lines.push({ text: `        ${label} ${item.file}`, kind: 'success' });
    }
  }

  if (status.unstaged.length > 0) {
    lines.push({ text: 'Changes not staged for commit:', kind: 'stdout' });
    for (const item of status.unstaged) {
      const label = item.kind === 'deleted' ? 'deleted:   ' : 'modified:  ';
      lines.push({ text: `        ${label} ${item.file}`, kind: 'stderr' });
    }
  }

  if (status.untracked.length > 0) {
    lines.push({ text: 'Untracked files:', kind: 'stdout' });
    lines.push({ text: '  (use "git add <file>..." to include in what will be committed)', kind: 'info' });
    for (const file of status.untracked) {
      lines.push({ text: `        ${file}`, kind: 'stderr' });
    }
  }

  if (
    status.staged.length === 0 &&
    status.unstaged.length === 0 &&
    status.untracked.length === 0 &&
    status.conflicted.length === 0 &&
    !state.mergeState
  ) {
    lines.push({ text: 'nothing to commit, working tree clean', kind: 'info' });
  }

  return {
    nextState: state,
    output: { lines, exitCode: 0 },
    mutatesState: false,
  };
}

export function gitAdd(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;
  if (args.length === 0) {
    return fail(state, 'Nothing specified, nothing added. Hint: Try "git add ." or "git add <file>".');
  }

  const nextStaging = { ...state.stagingArea };
  let remainingConflicts = state.mergeState ? [...state.mergeState.conflictedFiles] : null;

  if (args.includes('.') || args.includes('-A') || args.includes('--all')) {
    const synced: Record<string, string> = { ...state.workingDir };
    const hadConflicts = Boolean(state.mergeState && state.mergeState.conflictedFiles.length > 0);
    const changed = !sameFileMap(state.stagingArea, synced) || hadConflicts;
    const nextMergeState = state.mergeState
      ? { ...state.mergeState, conflictedFiles: [] }
      : null;
    return {
      nextState: changed
        ? { ...state, stagingArea: synced, mergeState: nextMergeState }
        : state,
      output: { lines: [], exitCode: 0 },
      mutatesState: changed,
    };
  }

  for (const raw of args) {
    const norm = normalizePath(raw);
    if (!norm.ok) return fail(state, `fatal: ${norm.error}`);
    const file = norm.path;
    const inWorking = hasOwnFile(state.workingDir, file);
    const inStaging = hasOwnFile(nextStaging, file);
    if (!inWorking && !inStaging) {
      return fail(state, `fatal: pathspec '${file}' did not match any files`);
    }
    if (inWorking) {
      nextStaging[file] = state.workingDir[file];
    } else {
      delete nextStaging[file];
    }
    if (remainingConflicts) {
      remainingConflicts = remainingConflicts.filter((c) => c !== file);
    }
  }

  const conflictsChanged = Boolean(
    state.mergeState &&
      remainingConflicts &&
      remainingConflicts.length !== state.mergeState.conflictedFiles.length
  );
  const changed = !sameFileMap(state.stagingArea, nextStaging) || conflictsChanged;
  const nextMergeState =
    state.mergeState && remainingConflicts
      ? { ...state.mergeState, conflictedFiles: remainingConflicts }
      : state.mergeState;

  return {
    nextState: changed
      ? { ...state, stagingArea: nextStaging, mergeState: nextMergeState }
      : state,
    output: { lines: [], exitCode: 0 },
    mutatesState: changed,
  };
}

export function gitRestore(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  const stagedFlag = args.includes('--staged');
  const files = args.filter((a) => a !== '--staged');
  if (files.length === 0) {
    return fail(state, 'fatal: you must specify path(s) to restore');
  }

  const headTree = getHeadTree(state);
  const nextWorking = { ...state.workingDir };
  const nextStaging = { ...state.stagingArea };

  for (const raw of files) {
    const norm = normalizePath(raw);
    if (!norm.ok) return fail(state, `error: ${norm.error}`);
    const file = norm.path;

    if (stagedFlag) {
      if (!hasOwnFile(nextStaging, file) && !hasOwnFile(headTree, file)) {
        return fail(state, `error: pathspec '${file}' did not match any file(s) known to git`);
      }
      if (hasOwnFile(headTree, file)) {
        nextStaging[file] = headTree[file];
      } else {
        delete nextStaging[file];
      }
    } else {
      if (!hasOwnFile(nextStaging, file)) {
        return fail(state, `error: pathspec '${file}' did not match any file(s) known to git`);
      }
      nextWorking[file] = nextStaging[file];
    }
  }

  return {
    nextState: { ...state, workingDir: nextWorking, stagingArea: nextStaging },
    output: { lines: [], exitCode: 0 },
    mutatesState: true,
  };
}

export function gitDiff(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  const stagedFlag = args.includes('--staged') || args.includes('--cached');
  const leftTree = stagedFlag ? getHeadTree(state) : state.stagingArea;
  const rightTree = stagedFlag ? state.stagingArea : state.workingDir;

  const keys = stagedFlag
    ? Array.from(new Set([...Object.keys(leftTree), ...Object.keys(rightTree)])).sort()
    : Object.keys(leftTree).sort();

  const lines: TerminalLine[] = [];
  for (const file of keys) {
    if (leftTree[file] !== rightTree[file]) {
      lines.push(...formatLineDiff(file, leftTree[file], rightTree[file]));
    }
  }

  return {
    nextState: state,
    output: { lines, exitCode: 0 },
    mutatesState: false,
  };
}

export function gitCommit(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (state.mergeState && state.mergeState.conflictedFiles.length > 0) {
    return fail(
      state,
      'error: Committing is not possible because you have unmerged files. Fix them and run "git add <file>".'
    );
  }

  const mIndex = args.indexOf('-m');
  const message = mIndex !== -1 ? args[mIndex + 1] : undefined;
  if (!message || !message.trim()) {
    return fail(state, 'error: commit message required. Usage: git commit -m "<message>"');
  }
  if (args.length > 2 || mIndex !== 0) {
    return fail(
      state,
      'error: unexpected arguments after -m. Wrap multi-word commit messages in quotes, e.g. git commit -m "fix bug".'
    );
  }

  const status = computeWorkingStatus(state);
  const isCompletingMerge = state.mergeState !== null;
  if (status.staged.length === 0 && !isCompletingMerge) {
    return fail(state, 'nothing to commit, working tree clean');
  }

  const headId = getHeadCommitId(state);
  const parents: string[] = [];
  if (headId) parents.push(headId);
  if (state.mergeState) parents.push(state.mergeState.incomingCommitId);

  const id = hashCommit(parents, message, state.nextSeq);
  const commit: GitCommit = {
    id,
    message,
    parents,
    tree: { ...state.stagingArea },
    seq: state.nextSeq,
  };

  const nextBranches = { ...state.branches };
  let nextHead = state.head;
  if (state.head.type === 'branch') {
    nextBranches[state.head.name] = id;
  } else {
    nextHead = { type: 'detached', commitId: id };
  }

  const branchLabel =
    state.head.type === 'branch'
      ? `${state.head.name}${headId ? '' : ' (root-commit)'}`
      : 'detached HEAD';

  return {
    nextState: {
      ...state,
      commits: { ...state.commits, [id]: commit },
      commitOrder: [...state.commitOrder, id],
      branches: nextBranches,
      head: nextHead,
      mergeState: null,
      nextSeq: state.nextSeq + 1,
    },
    output: {
      lines: [{ text: `[${branchLabel} ${id}] ${message}`, kind: 'success' }],
      exitCode: 0,
    },
    mutatesState: true,
  };
}

export function gitLog(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  const headId = getHeadCommitId(state);
  if (!headId) {
    const branchName = state.head.type === 'branch' ? state.head.name : 'HEAD';
    return fail(state, `fatal: your current branch '${branchName}' does not have any commits yet`);
  }

  const oneline = args.includes('--oneline');
  const visited = new Set<string>();
  const ordered: GitCommit[] = [];
  const queue: string[] = [headId];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const commit = state.commits[id];
    if (!commit) continue;
    ordered.push(commit);
    for (const p of commit.parents) {
      if (!visited.has(p)) queue.push(p);
    }
  }
  ordered.sort((a, b) => b.seq - a.seq);

  const refsByCommit = new Map<string, string[]>();
  for (const [branch, cid] of Object.entries(state.branches)) {
    const list = refsByCommit.get(cid) ?? [];
    if (state.head.type === 'branch' && state.head.name === branch) {
      list.unshift(`HEAD -> ${branch}`);
    } else {
      list.push(branch);
    }
    refsByCommit.set(cid, list);
  }
  if (state.head.type === 'detached') {
    const list = refsByCommit.get(state.head.commitId) ?? [];
    list.unshift('HEAD');
    refsByCommit.set(state.head.commitId, list);
  }

  const lines: TerminalLine[] = [];
  for (const commit of ordered) {
    const refs = refsByCommit.get(commit.id);
    const refStr = refs && refs.length > 0 ? ` (${refs.join(', ')})` : '';
    if (oneline) {
      lines.push({ text: `${commit.id}${refStr} ${commit.message}`, kind: 'stdout' });
    } else {
      lines.push({ text: `commit ${commit.id}${refStr}`, kind: 'info' });
      if (commit.parents.length > 1) {
        lines.push({ text: `Merge: ${commit.parents.join(' ')}`, kind: 'stdout' });
      }
      lines.push({ text: `    ${commit.message}`, kind: 'stdout' });
    }
  }

  return {
    nextState: state,
    output: { lines, exitCode: 0 },
    mutatesState: false,
  };
}
