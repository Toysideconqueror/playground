import type { ExecuteResult, TerminalLine } from '../../core/types';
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

function isValidBranchName(name: string): boolean {
  return (
    name.length > 0 &&
    name !== 'HEAD' &&
    !name.startsWith('-') &&
    !/\s/.test(name) &&
    !name.includes('..') &&
    !name.includes('~') &&
    !name.includes('^')
  );
}

export function threeWayMergeTrees(
  base: FileMap,
  ours: FileMap,
  theirs: FileMap,
  theirsLabel: string
): { merged: FileMap; conflicts: string[] } {
  const allKeys = Array.from(
    new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)])
  ).sort();
  const merged: FileMap = {};
  const conflicts: string[] = [];

  for (const key of allKeys) {
    const b = base[key];
    const o = ours[key];
    const t = theirs[key];

    if (o === t) {
      if (o !== undefined) merged[key] = o;
      continue;
    }
    if (o === b) {
      if (t !== undefined) merged[key] = t;
      continue;
    }
    if (t === b) {
      if (o !== undefined) merged[key] = o;
      continue;
    }

    conflicts.push(key);
    merged[key] = [
      '<<<<<<< HEAD',
      o ?? '',
      '=======',
      t ?? '',
      `>>>>>>> ${theirsLabel}`,
    ].join('\n');
  }

  return { merged, conflicts };
}

function switchToTargetCommit(
  state: GitState,
  targetCommitId: string,
  nextHead: GitState['head'],
  successLines: TerminalLine[],
  extraBranches?: Record<string, string>
): ExecuteResult<GitState> {
  if (state.mergeState !== null) {
    return fail(
      state,
      'error: you need to resolve your current index first (unresolved merge in progress)'
    );
  }

  const currentTree = getHeadTree(state);
  const targetTree = state.commits[targetCommitId]?.tree ?? {};
  const status = computeWorkingStatus(state);

  const dirtyFiles = new Set<string>([
    ...status.staged.map((s) => s.file),
    ...status.unstaged.map((u) => u.file),
  ]);

  const colliding: string[] = [];
  for (const file of dirtyFiles) {
    if (currentTree[file] !== targetTree[file]) {
      colliding.push(file);
    }
  }
  for (const file of status.untracked) {
    if (file in targetTree) {
      colliding.push(file);
    }
  }

  if (colliding.length > 0) {
    return fail(
      state,
      `error: Your local changes to the following files would be overwritten by checkout: ${colliding.sort().join(', ')}`
    );
  }

  const nextStaging: FileMap = { ...targetTree };
  const nextWorking: FileMap = { ...targetTree };

  // Preserve untracked files that do not collide with targetTree
  for (const file of status.untracked) {
    nextWorking[file] = state.workingDir[file];
  }

  // Preserve dirty changes for files identical between currentTree and targetTree
  for (const file of dirtyFiles) {
    if (file in state.stagingArea) {
      nextStaging[file] = state.stagingArea[file];
    } else {
      delete nextStaging[file];
    }
    if (file in state.workingDir) {
      nextWorking[file] = state.workingDir[file];
    } else {
      delete nextWorking[file];
    }
  }

  return {
    nextState: {
      ...state,
      branches: extraBranches ?? state.branches,
      head: nextHead,
      stagingArea: nextStaging,
      workingDir: nextWorking,
    },
    output: { lines: successLines, exitCode: 0 },
    mutatesState: true,
  };
}

export function gitBranch(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    const names = Object.keys(state.branches).sort();
    if (names.length === 0) {
      return { nextState: state, output: { lines: [], exitCode: 0 }, mutatesState: false };
    }
    const lines: TerminalLine[] = names.map((name) => {
      const isCurrent = state.head.type === 'branch' && state.head.name === name;
      return {
        text: `${isCurrent ? '* ' : '  '}${name}`,
        kind: isCurrent ? 'success' : 'stdout',
      };
    });
    return { nextState: state, output: { lines, exitCode: 0 }, mutatesState: false };
  }

  if (args[0] === '-d' || args[0] === '-D') {
    const force = args[0] === '-D';
    const target = args[1];
    if (!target) {
      return fail(state, 'fatal: branch name required');
    }
    if (!(target in state.branches)) {
      return fail(state, `error: branch '${target}' not found.`);
    }
    if (state.head.type === 'branch' && state.head.name === target) {
      return fail(state, `error: Cannot delete branch '${target}' checked out at '/workspace/repo'`);
    }
    const headId = getHeadCommitId(state);
    const targetId = state.branches[target];
    if (!force && headId && !isAncestor(state, targetId, headId)) {
      return fail(
        state,
        `error: The branch '${target}' is not fully merged. If you are sure, run 'git branch -D ${target}'.`
      );
    }

    const nextBranches = { ...state.branches };
    delete nextBranches[target];
    return {
      nextState: { ...state, branches: nextBranches },
      output: {
        lines: [{ text: `Deleted branch ${target} (was ${targetId}).`, kind: 'stdout' }],
        exitCode: 0,
      },
      mutatesState: true,
    };
  }

  const newName = args[0];
  if (!isValidBranchName(newName)) {
    return fail(state, `fatal: '${newName}' is not a valid branch name`);
  }
  if (newName in state.branches) {
    return fail(state, `fatal: a branch named '${newName}' already exists`);
  }
  const headId = getHeadCommitId(state);
  if (!headId) {
    return fail(state, 'fatal: not a valid object name: HEAD (make an initial commit first)');
  }

  return {
    nextState: {
      ...state,
      branches: { ...state.branches, [newName]: headId },
    },
    output: { lines: [], exitCode: 0 },
    mutatesState: true,
  };
}

export function gitCheckout(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    return fail(state, 'error: you must specify a branch or commit to checkout');
  }

  if (args[0] === '-b') {
    const newBranch = args[1];
    if (!newBranch || !isValidBranchName(newBranch)) {
      return fail(state, `fatal: '${newBranch ?? ''}' is not a valid branch name`);
    }
    if (newBranch in state.branches) {
      return fail(state, `fatal: a branch named '${newBranch}' already exists`);
    }
    const headId = getHeadCommitId(state);
    if (!headId) {
      return fail(state, 'fatal: cannot create branch before initial commit');
    }
    if (state.mergeState !== null) {
      return fail(state, 'error: you need to resolve your current index first');
    }
    return {
      nextState: {
        ...state,
        branches: { ...state.branches, [newBranch]: headId },
        head: { type: 'branch', name: newBranch },
      },
      output: {
        lines: [{ text: `Switched to a new branch '${newBranch}'`, kind: 'success' }],
        exitCode: 0,
      },
      mutatesState: true,
    };
  }

  const target = args[0];
  if (target in state.branches) {
    if (state.head.type === 'branch' && state.head.name === target) {
      return {
        nextState: state,
        output: { lines: [{ text: `Already on '${target}'`, kind: 'info' }], exitCode: 0 },
        mutatesState: false,
      };
    }
    return switchToTargetCommit(
      state,
      state.branches[target],
      { type: 'branch', name: target },
      [{ text: `Switched to branch '${target}'`, kind: 'success' }]
    );
  }

  const resolved = resolveRef(state, target);
  if (!resolved.ok) {
    return fail(state, `error: pathspec '${target}' did not match any branch or commit known to git`);
  }

  return switchToTargetCommit(
    state,
    resolved.commitId,
    { type: 'detached', commitId: resolved.commitId },
    [
      { text: `Note: switching to '${target}'.`, kind: 'info' },
      { text: `HEAD is now at ${resolved.commitId} ${state.commits[resolved.commitId].message}`, kind: 'info' },
    ]
  );
}

export function gitSwitch(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    return fail(state, 'fatal: missing branch name');
  }

  if (args[0] === '-c') {
    const newBranch = args[1];
    if (!newBranch) return fail(state, 'fatal: missing branch name after -c');
    return gitCheckout(state, ['-b', newBranch]);
  }

  const target = args[0];
  if (!(target in state.branches)) {
    return fail(state, `fatal: invalid reference: ${target}`);
  }
  return gitCheckout(state, [target]);
}

export function gitMerge(state: GitState, args: string[]): ExecuteResult<GitState> {
  const guard = requireRepo(state);
  if (guard) return guard;

  if (args.length === 0) {
    return fail(state, 'fatal: specify a branch to merge');
  }
  if (state.mergeState !== null) {
    return fail(state, 'error: Merging is not possible because you have unmerged files.');
  }

  const status = computeWorkingStatus(state);
  if (status.staged.length > 0 || status.unstaged.length > 0) {
    return fail(
      state,
      'error: Your local changes to the following files would be overwritten by merge. Please commit or restore them before you merge.'
    );
  }

  const headId = getHeadCommitId(state);
  if (!headId) {
    return fail(state, 'fatal: cannot merge into an unborn branch');
  }

  const targetName = args[0];
  const resolved = resolveRef(state, targetName);
  if (!resolved.ok) {
    return fail(state, `merge: ${targetName} - not something we can merge`);
  }
  const targetId = resolved.commitId;

  if (targetId === headId || isAncestor(state, targetId, headId)) {
    return {
      nextState: state,
      output: { lines: [{ text: 'Already up to date.', kind: 'info' }], exitCode: 0 },
      mutatesState: false,
    };
  }

  const targetTree = state.commits[targetId].tree;
  const untrackedOverlay: FileMap = {};
  for (const f of status.untracked) {
    untrackedOverlay[f] = state.workingDir[f];
  }

  // Fast-forward merge
  if (isAncestor(state, headId, targetId)) {
    const ffCollisions = status.untracked.filter((f) => f in targetTree).sort();
    if (ffCollisions.length > 0) {
      return fail(
        state,
        `error: The following untracked working tree files would be overwritten by merge: ${ffCollisions.join(', ')}`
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
        lines: [
          { text: `Updating ${headId}..${targetId}`, kind: 'info' },
          { text: 'Fast-forward', kind: 'success' },
        ],
        exitCode: 0,
      },
      mutatesState: true,
    };
  }

  // 3-way merge
  const lcaId = findLowestCommonAncestor(state, headId, targetId);
  const baseTree = lcaId ? state.commits[lcaId].tree : {};
  const headTree = getHeadTree(state);
  const { merged, conflicts } = threeWayMergeTrees(baseTree, headTree, targetTree, targetName);

  const mergeCollisions = status.untracked.filter((f) => f in merged).sort();
  if (mergeCollisions.length > 0) {
    return fail(
      state,
      `error: The following untracked working tree files would be overwritten by merge: ${mergeCollisions.join(', ')}`
    );
  }

  if (conflicts.length > 0) {
    const nextStaging: FileMap = { ...merged };
    for (const c of conflicts) {
      if (c in headTree) {
        nextStaging[c] = headTree[c];
      } else {
        delete nextStaging[c];
      }
    }

    const lines: TerminalLine[] = conflicts.map((file) => ({
      text: `CONFLICT (content): Merge conflict in ${file}`,
      kind: 'stderr',
    }));
    lines.push({
      text: 'Automatic merge failed; fix conflicts and then commit the result.',
      kind: 'stderr',
    });

    return {
      nextState: {
        ...state,
        workingDir: { ...untrackedOverlay, ...merged },
        stagingArea: nextStaging,
        mergeState: {
          incomingBranch: targetName,
          incomingCommitId: targetId,
          conflictedFiles: conflicts,
        },
      },
      output: { lines, exitCode: 1 },
      mutatesState: true,
    };
  }

  const currentLabel = state.head.type === 'branch' ? state.head.name : 'HEAD';
  const message = `Merge branch '${targetName}' into ${currentLabel}`;
  const parents = [headId, targetId];
  const mergeId = hashCommit(parents, message, state.nextSeq);
  const mergeCommit: GitCommit = {
    id: mergeId,
    message,
    parents,
    tree: { ...merged },
    seq: state.nextSeq,
  };

  const nextBranches = { ...state.branches };
  let nextHead = state.head;
  if (state.head.type === 'branch') {
    nextBranches[state.head.name] = mergeId;
  } else {
    nextHead = { type: 'detached', commitId: mergeId };
  }

  return {
    nextState: {
      ...state,
      commits: { ...state.commits, [mergeId]: mergeCommit },
      commitOrder: [...state.commitOrder, mergeId],
      branches: nextBranches,
      head: nextHead,
      stagingArea: { ...merged },
      workingDir: { ...untrackedOverlay, ...merged },
      nextSeq: state.nextSeq + 1,
    },
    output: {
      lines: [
        { text: "Merge made by the 'ort' strategy.", kind: 'success' },
        { text: `[${currentLabel} ${mergeId}] ${message}`, kind: 'info' },
      ],
      exitCode: 0,
    },
    mutatesState: true,
  };
}
