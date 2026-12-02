import type { TerminalLine } from '../../core/types';
import type { FileMap, GitCommit, GitState, WorkingStatus } from './types';

export function hashCommit(parents: string[], message: string, seq: number): string {
  const input = `${seq}|${parents.join(',')}|${message}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = (hash >>> 0).toString(16).padStart(8, '0');
  return unsigned.slice(0, 7);
}

export function createEmptyGitState(initialized = false): GitState {
  return {
    initialized,
    workingDir: {},
    stagingArea: {},
    commits: {},
    commitOrder: [],
    branches: {},
    head: { type: 'branch', name: 'main' },
    mergeState: null,
    nextSeq: 1,
  };
}

export function createInitialRepoState(
  files: FileMap = { 'README.md': '# Git Playground' },
  commitMessage = 'Initial commit'
): GitState {
  const tree: FileMap = { ...files };
  const id = hashCommit([], commitMessage, 1);
  const rootCommit: GitCommit = {
    id,
    message: commitMessage,
    parents: [],
    tree,
    seq: 1,
  };
  return {
    initialized: true,
    workingDir: { ...tree },
    stagingArea: { ...tree },
    commits: { [id]: rootCommit },
    commitOrder: [id],
    branches: { main: id },
    head: { type: 'branch', name: 'main' },
    mergeState: null,
    nextSeq: 2,
  };
}

export function getHeadCommitId(state: GitState): string | null {
  if (state.head.type === 'detached') {
    return state.head.commitId;
  }
  return state.branches[state.head.name] ?? null;
}

export function getHeadTree(state: GitState): FileMap {
  const headId = getHeadCommitId(state);
  if (!headId || !state.commits[headId]) return {};
  return state.commits[headId].tree;
}

export function resolveRef(
  state: GitState,
  ref: string
): { ok: true; commitId: string } | { ok: false; error: string } {
  const match = ref.match(/^([^~^]+)((?:~\d*|\^)*)$/);
  if (!match) {
    return { ok: false, error: `fatal: ambiguous argument '${ref}': unknown revision` };
  }

  const [, baseRef, modifiers] = match;
  let commitId: string | null = null;

  if (baseRef === 'HEAD') {
    commitId = getHeadCommitId(state);
    if (!commitId) {
      return { ok: false, error: `fatal: ambiguous argument '${ref}': unknown revision` };
    }
  } else if (baseRef in state.branches) {
    commitId = state.branches[baseRef];
  } else if (baseRef in state.commits) {
    commitId = baseRef;
  } else if (/^[0-9a-f]{4,7}$/i.test(baseRef)) {
    const lower = baseRef.toLowerCase();
    const matches = state.commitOrder.filter((id) => id.startsWith(lower));
    if (matches.length === 1) {
      commitId = matches[0];
    } else if (matches.length > 1) {
      return { ok: false, error: `fatal: short SHA1 '${baseRef}' is ambiguous` };
    }
  }

  if (!commitId) {
    return { ok: false, error: `fatal: ambiguous argument '${ref}': unknown revision` };
  }

  // Apply ^ and ~N hops along first-parent lineage
  let currentId: string = commitId;
  const hopPattern = /~(\d*)|\^/g;
  let hopMatch: RegExpExecArray | null;
  while ((hopMatch = hopPattern.exec(modifiers)) !== null) {
    const steps = hopMatch[0] === '^' ? 1 : hopMatch[1] === '' ? 1 : Number(hopMatch[1]);
    for (let i = 0; i < steps; i++) {
      const commit: GitCommit | undefined = state.commits[currentId];
      if (!commit || commit.parents.length === 0) {
        return { ok: false, error: `fatal: ambiguous argument '${ref}': unknown revision` };
      }
      currentId = commit.parents[0];
    }
  }

  return { ok: true, commitId: currentId };
}

export function getReachableCommitIds(state: GitState): Set<string> {
  const visited = new Set<string>();
  const queue: string[] = [];

  for (const tip of Object.values(state.branches)) {
    if (tip) queue.push(tip);
  }
  const headId = getHeadCommitId(state);
  if (headId) queue.push(headId);

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const commit = state.commits[id];
    if (commit) {
      for (const p of commit.parents) {
        if (!visited.has(p)) queue.push(p);
      }
    }
  }
  return visited;
}

export function isAncestor(state: GitState, ancestorId: string, descendantId: string): boolean {
  if (ancestorId === descendantId) return true;
  const visited = new Set<string>();
  const queue: string[] = [descendantId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const commit = state.commits[id];
    if (!commit) continue;
    for (const p of commit.parents) {
      if (p === ancestorId) return true;
      if (!visited.has(p)) queue.push(p);
    }
  }
  return false;
}

function ancestorDistances(state: GitState, startId: string): Map<string, number> {
  const dist = new Map<string, number>([[startId, 0]]);
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const d = dist.get(id)!;
    const commit = state.commits[id];
    if (!commit) continue;
    for (const p of commit.parents) {
      if (!dist.has(p)) {
        dist.set(p, d + 1);
        queue.push(p);
      }
    }
  }
  return dist;
}

export function findLowestCommonAncestor(
  state: GitState,
  commitA: string,
  commitB: string
): string | null {
  const distA = ancestorDistances(state, commitA);
  const distB = ancestorDistances(state, commitB);
  let bestId: string | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const [id, dA] of distA.entries()) {
    const dB = distB.get(id);
    if (dB !== undefined) {
      const score = dA + dB;
      if (score < bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
  }
  return bestId;
}

export function computeWorkingStatus(state: GitState): WorkingStatus {
  const headTree = getHeadTree(state);
  const staged: WorkingStatus['staged'] = [];
  const unstaged: WorkingStatus['unstaged'] = [];
  const untracked: string[] = [];
  const conflicted = state.mergeState ? [...state.mergeState.conflictedFiles].sort() : [];
  const conflictedSet = new Set(conflicted);

  const headAndStagedKeys = Array.from(
    new Set([...Object.keys(headTree), ...Object.keys(state.stagingArea)])
  ).sort();

  for (const file of headAndStagedKeys) {
    if (conflictedSet.has(file)) continue;
    const inHead = Object.prototype.hasOwnProperty.call(headTree, file);
    const inStaged = Object.prototype.hasOwnProperty.call(state.stagingArea, file);
    if (!inHead && inStaged) {
      staged.push({ file, kind: 'new' });
    } else if (inHead && !inStaged) {
      staged.push({ file, kind: 'deleted' });
    } else if (inHead && inStaged && headTree[file] !== state.stagingArea[file]) {
      staged.push({ file, kind: 'modified' });
    }
  }

  for (const file of Object.keys(state.stagingArea).sort()) {
    if (conflictedSet.has(file)) continue;
    if (!Object.prototype.hasOwnProperty.call(state.workingDir, file)) {
      unstaged.push({ file, kind: 'deleted' });
    } else if (state.workingDir[file] !== state.stagingArea[file]) {
      unstaged.push({ file, kind: 'modified' });
    }
  }

  for (const file of Object.keys(state.workingDir).sort()) {
    if (conflictedSet.has(file)) continue;
    if (!Object.prototype.hasOwnProperty.call(state.stagingArea, file)) {
      untracked.push(file);
    }
  }

  return { staged, unstaged, untracked, conflicted };
}

export function formatLineDiff(
  file: string,
  before: string | undefined,
  after: string | undefined
): TerminalLine[] {
  const lines: TerminalLine[] = [
    { text: `diff --git a/${file} b/${file}`, kind: 'info' },
    { text: `--- ${before === undefined ? '/dev/null' : `a/${file}`}`, kind: 'info' },
    { text: `+++ ${after === undefined ? '/dev/null' : `b/${file}`}`, kind: 'info' },
  ];

  const oldLines = before !== undefined ? (before === '' ? [] : before.split('\n')) : [];
  const newLines = after !== undefined ? (after === '' ? [] : after.split('\n')) : [];
  const maxLen = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < maxLen; i++) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b) {
      lines.push({ text: ` ${a}`, kind: 'stdout' });
    } else {
      if (a !== undefined) lines.push({ text: `-${a}`, kind: 'diff-del' });
      if (b !== undefined) lines.push({ text: `+${b}`, kind: 'diff-add' });
    }
  }

  return lines;
}
