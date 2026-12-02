import { describe, it, expect } from 'vitest';
import {
  hashCommit,
  createInitialRepoState,
  resolveRef,
  computeWorkingStatus,
  getReachableCommitIds,
} from '../refs';

describe('refs', () => {
  it('generates deterministic 7-char hex commit hashes', () => {
    const h1 = hashCommit([], 'Initial commit', 1);
    const h2 = hashCommit([], 'Initial commit', 1);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{7}$/);
  });

  it('resolves HEAD, branch names, hash prefixes, and rejects out-of-bounds HEAD~N', () => {
    const s = createInitialRepoState({ 'README.md': '# Hello' }, 'Initial commit');
    const rootId = s.commitOrder[0];
    expect(resolveRef(s, 'HEAD')).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, 'main')).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, rootId.slice(0, 4))).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, 'HEAD~5').ok).toBe(false);
    expect(getReachableCommitIds(s).has(rootId)).toBe(true);
  });

  it('computes staged, unstaged, and untracked files accurately', () => {
    const base = createInitialRepoState({ 'a.txt': 'v1', 'b.txt': 'v1' });
    const s = {
      ...base,
      workingDir: { 'a.txt': 'v2', 'b.txt': 'v1', 'c.txt': 'new' },
      stagingArea: { 'a.txt': 'v1', 'b.txt': 'staged-v2' },
    };
    const status = computeWorkingStatus(s);
    expect(status.staged).toEqual([{ file: 'b.txt', kind: 'modified' }]);
    expect(status.unstaged).toEqual([
      { file: 'a.txt', kind: 'modified' },
      { file: 'b.txt', kind: 'modified' },
    ]);
    expect(status.untracked).toEqual(['c.txt']);
  });
});
