import { describe, it, expect } from 'vitest';
import { createInitialRepoState, getHeadCommitId, getReachableCommitIds } from '../refs';
import { gitAdd, gitCommit } from '../basicCommands';
import { gitMerge, gitSwitch } from '../branchCommands';
import { gitRebase, gitReset, gitCherryPick } from '../historyCommands';

describe('historyCommands', () => {
  it('rebases feature commits linearly onto main while preserving old commits as orphaned', () => {
    let s = createInitialRepoState({ 'base.txt': '1' }, 'c1');
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'f.txt': 'feat' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'f1']).nextState;
    const oldF1 = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'm.txt': 'main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c2']).nextState;
    const mainTip = getHeadCommitId(s)!;

    s = gitSwitch(s, ['feature']).nextState;
    const res = gitRebase(s, ['main']);
    expect(res.output.exitCode).toBe(0);
    const newF1 = getHeadCommitId(res.nextState)!;
    expect(newF1).not.toBe(oldF1);
    expect(res.nextState.commits[newF1].parents).toEqual([mainTip]);
    expect(res.nextState.commits[oldF1]).toBeDefined();
    expect(getReachableCommitIds(res.nextState).has(oldF1)).toBe(false);
  });

  it('blocks rebase when working tree is dirty or merge conflict is active', () => {
    let s = createInitialRepoState({ 'a.txt': '1' });
    s = { ...s, workingDir: { 'a.txt': 'dirty' } };
    const res = gitRebase(s, ['main']);
    expect(res.output.exitCode).toBe(1);
    expect(res.mutatesState).toBe(false);
  });

  it('applies git reset --soft, --mixed, and --hard accurately and rejects invalid refs', () => {
    let s = createInitialRepoState({ 'a.txt': 'v1' }, 'c1');
    const c1 = getHeadCommitId(s)!;
    s = { ...s, workingDir: { 'a.txt': 'v2' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c2']).nextState;
    const c2 = getHeadCommitId(s)!;

    const bad = gitReset(s, ['HEAD~99']);
    expect(bad.output.exitCode).toBe(1);
    expect(bad.mutatesState).toBe(false);

    const soft = gitReset(s, ['--soft', 'HEAD~1']).nextState;
    expect(soft.branches.main).toBe(c1);
    expect(soft.stagingArea['a.txt']).toBe('v2');
    expect(soft.workingDir['a.txt']).toBe('v2');
    expect(soft.commits[c2]).toBeDefined();

    const mixed = gitReset(s, ['--mixed', 'HEAD~1']).nextState;
    expect(mixed.stagingArea['a.txt']).toBe('v1');
    expect(mixed.workingDir['a.txt']).toBe('v2');

    const hard = gitReset(s, ['--hard', 'HEAD~1']).nextState;
    expect(hard.stagingArea['a.txt']).toBe('v1');
    expect(hard.workingDir['a.txt']).toBe('v1');
  });

  it('cherry-picks a single commit onto HEAD', () => {
    let s = createInitialRepoState({ 'base.txt': '1' });
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'pick.txt': 'picked' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'pick me']).nextState;
    const pickId = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    const res = gitCherryPick(s, [pickId.slice(0, 5)]);
    expect(res.output.exitCode).toBe(0);
    expect(res.nextState.workingDir['pick.txt']).toBe('picked');
    expect(res.nextState.commits[res.nextState.branches.main].message).toBe('pick me');
  });

  it('rebases a branch containing a prior merge commit without replaying root or pre-LCA commits', () => {
    let s = createInitialRepoState({ 'README.md': 'v1' }, 'c1');
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'feat.txt': 'f1' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'f1']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'README.md': 'v2' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c2']).nextState;

    // Merge main into feature (creates merge commit whose parents[1] is c2)
    s = gitSwitch(s, ['feature']).nextState;
    s = gitMerge(s, ['main']).nextState;

    // Advance main again
    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'c3.txt': '3' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c3']).nextState;
    const c3Id = getHeadCommitId(s)!;

    // Rebase feature onto main: should replay ONLY f1 onto c3, never c1
    s = gitSwitch(s, ['feature']).nextState;
    const res = gitRebase(s, ['main']);
    expect(res.output.exitCode).toBe(0);
    const tipId = getHeadCommitId(res.nextState)!;
    expect(res.nextState.commits[tipId].message).toBe('f1');
    expect(res.nextState.commits[tipId].parents).toEqual([c3Id]);
  });

  it('aborts rebase and cherry-pick when an untracked file would be overwritten', () => {
    let s = createInitialRepoState({ 'base.txt': '1' }, 'c1');
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'incoming.txt': 'from-feature' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'add incoming']).nextState;
    const featId = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'incoming.txt': 'local-untracked' } };

    const cpRes = gitCherryPick(s, [featId]);
    expect(cpRes.output.exitCode).toBe(1);
    expect(cpRes.mutatesState).toBe(false);
    expect(cpRes.nextState.workingDir['incoming.txt']).toBe('local-untracked');

    const rbRes = gitRebase(s, ['feature']);
    expect(rbRes.output.exitCode).toBe(1);
    expect(rbRes.mutatesState).toBe(false);
    expect(rbRes.nextState.workingDir['incoming.txt']).toBe('local-untracked');
  });

  it('aborts rebase when merge conflict is active or when replaying creates a content conflict', () => {
    let s = createInitialRepoState({ 'shared.txt': 'base' }, 'c1');
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'feat-edit' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'feat edit']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'main-edit' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'main edit']).nextState;

    // 1. Rebase conflict aborts cleanly without mutation
    const featState = gitSwitch(s, ['feature']).nextState;
    const conflictRebase = gitRebase(featState, ['main']);
    expect(conflictRebase.output.exitCode).toBe(1);
    expect(conflictRebase.mutatesState).toBe(false);
    expect(conflictRebase.output.lines[0].text).toContain('CONFLICT');

    // 2. Active mergeState blocks rebase
    const mergingState = gitMerge(s, ['feature']).nextState;
    expect(mergingState.mergeState).not.toBeNull();
    const blockedRebase = gitRebase(mergingState, ['feature']);
    expect(blockedRebase.output.exitCode).toBe(1);
    expect(blockedRebase.mutatesState).toBe(false);
  });
});
