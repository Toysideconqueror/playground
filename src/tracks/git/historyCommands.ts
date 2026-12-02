import type { ExecuteResult, TerminalLine } from '../../core/types';
import { threeWayMergeTrees } from './branchCommands';
import {
  computeWorkingStatus,
  findLowestCommonAncestor,
  getHeadCommitId,
  getHeadTree,
  hashCommit,
  isAncestor,
  resolveRef,
} from './refs';
import type { FileMap, GitCommit, GitState } from './types';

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

function hasDirtyIndexOrWorking(state: GitState): boolean {
  const status = computeWorkingStatus(state);
  return status.staged.length > 0 || status.unstaged.length > 0;
}

function getAncestorSet(state: GitState, startId: string): Set<string> {
  const visited = new Set<string>();
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const commit = state.commits[id];
    if (!commit) continue;
    for (const p of commit.parents) {
      if (!visited.has(p)) queue.push(p);
    }
  }
  return visited;
}

function findUntrackedCollisions(untracked: string[], incomingTree: FileMap): string[] {
  return untracked.filter((f) => f in incomingTree).sort();
}

export function gitRebase(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    return fail(state, 'fatal: specify an upstream branch to rebase onto');
  }
  if (state.mergeState !== null) {
    return fail(state, 'error: cannot rebase: you have unmerged files.');
  }
  if (hasDirtyIndexOrWorking(state)) {
    return fail(state, 'error: cannot rebase: You have unstaged or uncommitted changes.');
  }

  const headId = getHeadCommitId(state);
  if (!headId) {
    return fail(state, 'fatal: cannot rebase an unborn branch');
  }

  const targetName = args[0];
  const resolved = resolveRef(state, targetName);
  if (!resolved.ok) {
    return fail(state, `fatal: invalid upstream '${targetName}'`);
  }
  const targetId = resolved.commitId;

  if (targetId === headId || isAncestor(state, targetId, headId)) {
    const label = state.head.type === 'branch' ? state.head.name : 'HEAD';
    return {
      nextState: state,
      output: { lines: [{ text: `Current branch ${label} is up to date.`, kind: 'info' }], exitCode: 0 },
      mutatesState: false,
    };
  }

  const untrackedFiles = computeWorkingStatus(state).untracked;
  const untrackedOverlay: FileMap = {};
  for (const f of untrackedFiles) {
    untrackedOverlay[f] = state.workingDir[f];
  }

  // Fast-forward rebase if HEAD is ancestor of target
  if (isAncestor(state, headId, targetId)) {
    const targetTree = state.commits[targetId].tree;
    const collisions = findUntrackedCollisions(untrackedFiles, targetTree);
    if (collisions.length > 0) {
      return fail(
        state,
        `error: The following untracked working tree files would be overwritten by rebase: ${collisions.join(', ')}`
      );
    }
    const nextBranches = { ...state.branches };
    let nextHead = state.head;
    if (state.head.type === 'branch') {
      nextBranches[state.head.name] = targetId;
    } else {
      nextHead = { type: 'detached', commitId: targetId };
    }
    return {
      nextState: {
        ...state,
        branches: nextBranches,
        head: nextHead,
        stagingArea: { ...targetTree },
        workingDir: { ...untrackedOverlay, ...targetTree },
      },
      output: {
        lines: [{ text: `Fast-forwarded to ${targetName} (${targetId}).`, kind: 'success' }],
        exitCode: 0,
      },
      mutatesState: true,
    };
  }

  const lcaId = findLowestCommonAncestor(state, headId, targetId);
  if (!lcaId) {
    return fail(state, 'fatal: cannot rebase commits with no common ancestor');
  }

  // Collect all non-merge commits reachable from headId that are not ancestors of targetId
  const upstreamAncestors = getAncestorSet(state, targetId);
  const headAncestors = getAncestorSet(state, headId);
  const toReplay: GitCommit[] = [];
  for (const id of headAncestors) {
    if (upstreamAncestors.has(id)) continue;
    const c = state.commits[id];
    if (c && c.parents.length <= 1) {
      toReplay.push(c);
    }
  }
  toReplay.sort((a, b) => a.seq - b.seq);

  let currentTipId = targetId;
  let currentTipTree: FileMap = { ...state.commits[targetId].tree };
  let nextSeq = state.nextSeq;
  const nextCommits = { ...state.commits };
  const nextCommitOrder = [...state.commitOrder];

  for (const commit of toReplay) {
    const parentId = commit.parents[0];
    const baseTree = parentId && state.commits[parentId] ? state.commits[parentId].tree : {};
    const { merged, conflicts } = threeWayMergeTrees(baseTree, currentTipTree, commit.tree, commit.id);
    if (conflicts.length > 0) {
      return fail(
        state,
        `CONFLICT (content): Rebase conflict in ${conflicts.join(', ')}. Aborted rebase without modifying repository.`
      );
    }

    const newId = hashCommit([currentTipId], commit.message, nextSeq);
    const replayed: GitCommit = {
      id: newId,
      message: commit.message,
      parents: [currentTipId],
      tree: { ...merged },
      seq: nextSeq,
    };
    nextCommits[newId] = replayed;
    nextCommitOrder.push(newId);
    currentTipId = newId;
    currentTipTree = merged;
    nextSeq++;
  }

  const replayCollisions = findUntrackedCollisions(untrackedFiles, currentTipTree);
  if (replayCollisions.length > 0) {
    return fail(
      state,
      `error: The following untracked working tree files would be overwritten by rebase: ${replayCollisions.join(', ')}`
    );
  }

  const nextBranches = { ...state.branches };
  let nextHead = state.head;
  if (state.head.type === 'branch') {
    nextBranches[state.head.name] = currentTipId;
  } else {
    nextHead = { type: 'detached', commitId: currentTipId };
  }

  const branchLabel = state.head.type === 'branch' ? `refs/heads/${state.head.name}` : 'HEAD';
  return {
    nextState: {
      ...state,
      commits: nextCommits,
      commitOrder: nextCommitOrder,
      branches: nextBranches,
      head: nextHead,
      stagingArea: { ...currentTipTree },
      workingDir: { ...untrackedOverlay, ...currentTipTree },
      nextSeq,
    },
    output: {
      lines: [
        {
          text: `Successfully rebased and updated ${branchLabel} (${toReplay.length} commit${toReplay.length === 1 ? '' : 's'} replayed).`,
          kind: 'success',
        },
      ],
      exitCode: 0,
    },
    mutatesState: true,
  };
}

export function gitReset(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  let mode: 'soft' | 'mixed' | 'hard' = 'mixed';
  const rest: string[] = [];

  for (const arg of args) {
    if (arg === '--soft') mode = 'soft';
    else if (arg === '--mixed') mode = 'mixed';
    else if (arg === '--hard') mode = 'hard';
    else if (arg.startsWith('-')) {
      return fail(state, `error: unknown option '${arg}' (use --soft, --mixed, or --hard)`);
    } else {
      rest.push(arg);
    }
  }

  const targetRef = rest[0] ?? 'HEAD';
  const resolved = resolveRef(state, targetRef);
  if (!resolved.ok) {
    return fail(state, resolved.error);
  }

  const targetId = resolved.commitId;
  const targetCommit = state.commits[targetId];
  const targetTree = targetCommit.tree;

  const nextBranches = { ...state.branches };
  let nextHead = state.head;
  if (state.head.type === 'branch') {
    nextBranches[state.head.name] = targetId;
  } else {
    nextHead = { type: 'detached', commitId: targetId };
  }

  let nextStaging = state.stagingArea;
  let nextWorking = state.workingDir;

  if (mode === 'mixed') {
    nextStaging = { ...targetTree };
  } else if (mode === 'hard') {
    nextStaging = { ...targetTree };
    // Preserve untracked files? In real git --hard leaves untracked files intact while resetting tracked files
    const untracked = computeWorkingStatus(state).untracked;
    const preserved: FileMap = {};
    for (const f of untracked) {
      if (!(f in targetTree)) {
        preserved[f] = state.workingDir[f];
      }
    }
    nextWorking = { ...preserved, ...targetTree };
  }

  const lines: TerminalLine[] =
    mode === 'hard'
      ? [{ text: `HEAD is now at ${targetId} ${targetCommit.message}`, kind: 'success' }]
      : [{ text: `Reset (${mode}) to ${targetId} ${targetCommit.message}`, kind: 'info' }];

  return {
    nextState: {
      ...state,
      branches: nextBranches,
      head: nextHead,
      stagingArea: nextStaging,
      workingDir: nextWorking,
      mergeState: null,
    },
    output: { lines, exitCode: 0 },
    mutatesState: true,
  };
}

export function gitCherryPick(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    return fail(state, 'fatal: specify a commit hash to cherry-pick');
  }
  if (state.mergeState !== null) {
    return fail(state, 'error: cherry-pick is not possible because you have unmerged files.');
  }
  if (hasDirtyIndexOrWorking(state)) {
    return fail(state, 'error: your local changes would be overwritten by cherry-pick.');
  }

  const headId = getHeadCommitId(state);
  if (!headId) {
    return fail(state, 'fatal: cannot cherry-pick onto an unborn branch');
  }

  const resolved = resolveRef(state, args[0]);
  if (!resolved.ok) {
    return fail(state, `fatal: bad revision '${args[0]}'`);
  }
  const target = state.commits[resolved.commitId];
  const parentId = target.parents[0];
  const baseTree = parentId && state.commits[parentId] ? state.commits[parentId].tree : {};
  const headTree = getHeadTree(state);

  const { merged, conflicts } = threeWayMergeTrees(baseTree, headTree, target.tree, target.id);
  if (conflicts.length > 0) {
    return fail(
      state,
      `CONFLICT (content): Cherry-pick conflict in ${conflicts.join(', ')}. Aborted without modifying repository.`
    );
  }

  const untrackedFiles = computeWorkingStatus(state).untracked;
  const cpCollisions = findUntrackedCollisions(untrackedFiles, merged);
  if (cpCollisions.length > 0) {
    return fail(
      state,
      `error: The following untracked working tree files would be overwritten by cherry-pick: ${cpCollisions.join(', ')}`
    );
  }

  const untrackedOverlay: FileMap = {};
  for (const f of untrackedFiles) {
    untrackedOverlay[f] = state.workingDir[f];
  }

  const newId = hashCommit([headId], target.message, state.nextSeq);
  const newCommit: GitCommit = {
    id: newId,
    message: target.message,
    parents: [headId],
    tree: { ...merged },
    seq: state.nextSeq,
  };

  const nextBranches = { ...state.branches };
  let nextHead = state.head;
  if (state.head.type === 'branch') {
    nextBranches[state.head.name] = newId;
  } else {
    nextHead = { type: 'detached', commitId: newId };
  }

  const label = state.head.type === 'branch' ? state.head.name : 'detached HEAD';
  return {
    nextState: {
      ...state,
      commits: { ...state.commits, [newId]: newCommit },
      commitOrder: [...state.commitOrder, newId],
      branches: nextBranches,
      head: nextHead,
      stagingArea: { ...merged },
      workingDir: { ...untrackedOverlay, ...merged },
      nextSeq: state.nextSeq + 1,
    },
    output: {
      lines: [{ text: `[${label} ${newId}] ${target.message}`, kind: 'success' }],
      exitCode: 0,
    },
    mutatesState: true,
  };
}
