import { describe, it, expect } from 'vitest';
import { createInitialRepoState, getHeadCommitId } from '../refs';
import { gitAdd, gitCommit } from '../basicCommands';
import { gitBranch, gitCheckout, gitSwitch, gitMerge } from '../branchCommands';

describe('branchCommands', () => {
  it('creates, lists, switches, and deletes branches', () => {
    let s = createInitialRepoState({ 'a.txt': 'v1' });
    s = gitBranch(s, ['feature']).nextState;
    expect(s.branches.feature).toBe(s.branches.main);

    s = gitSwitch(s, ['feature']).nextState;
    expect(s.head).toEqual({ type: 'branch', name: 'feature' });

    const delCurrent = gitBranch(s, ['-d', 'feature']);
    expect(delCurrent.output.exitCode).toBe(1);

    s = gitCheckout(s, ['main']).nextState;
    s = gitBranch(s, ['-d', 'feature']).nextState;
    expect(s.branches.feature).toBeUndefined();
  });

  it('performs fast-forward merge and clean 3-way merge', () => {
    let s = createInitialRepoState({ 'a.txt': 'base' });
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'f.txt': 'feat' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'feat commit']).nextState;
    const featTip = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    const ffRes = gitMerge(s, ['feature']);
    expect(ffRes.output.lines.map((l) => l.text).join('\n')).toContain('Fast-forward');
    expect(ffRes.nextState.branches.main).toBe(featTip);

    // Diverge cleanly for 3-way merge
    s = ffRes.nextState;
    s = gitSwitch(s, ['-c', 'other']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'o.txt': 'other' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'other commit']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'm.txt': 'main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'main commit']).nextState;

    const mergeRes = gitMerge(s, ['other']);
    expect(mergeRes.output.exitCode).toBe(0);
    const mergeCommit = mergeRes.nextState.commits[mergeRes.nextState.branches.main];
    expect(mergeCommit.parents).toHaveLength(2);
    expect(mergeCommit.tree['o.txt']).toBe('other');
    expect(mergeCommit.tree['m.txt']).toBe('main');
  });

  it('detects 3-way conflict, blocks switch during conflict, and resolves via add + commit', () => {
    let s = createInitialRepoState({ 'shared.txt': 'base' });
    s = gitCheckout(s, ['-b', 'feature']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'from-feature' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'feature edit']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'from-main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'main edit']).nextState;

    const conflictRes = gitMerge(s, ['feature']);
    expect(conflictRes.output.exitCode).toBe(1);
    expect(conflictRes.output.lines.map((l) => l.text).join('\n')).toContain('CONFLICT (content)');
    s = conflictRes.nextState;
    expect(s.mergeState?.conflictedFiles).toEqual(['shared.txt']);
    expect(s.workingDir['shared.txt']).toContain('<<<<<<< HEAD');

    const blockedSwitch = gitSwitch(s, ['feature']);
    expect(blockedSwitch.output.exitCode).toBe(1);
    expect(blockedSwitch.mutatesState).toBe(false);

    // Resolve conflict
    s = { ...s, workingDir: { 'shared.txt': 'resolved' } };
    s = gitAdd(s, ['shared.txt']).nextState;
    expect(s.mergeState?.conflictedFiles).toEqual([]);
    const resolved = gitCommit(s, ['-m', 'resolve conflict']);
    expect(resolved.output.exitCode).toBe(0);
    expect(resolved.nextState.mergeState).toBeNull();
    expect(resolved.nextState.commits[resolved.nextState.branches.main].parents).toHaveLength(2);
  });

  it('aborts checkout when local uncommitted changes would be overwritten', () => {
    let s = createInitialRepoState({ 'app.txt': 'v1' });
    s = gitCheckout(s, ['-b', 'feature']).nextState;
    s = { ...s, workingDir: { 'app.txt': 'v2' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'v2']).nextState;
    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { 'app.txt': 'dirty-local' } };

    const blocked = gitCheckout(s, ['feature']);
    expect(blocked.output.exitCode).toBe(1);
    expect(blocked.mutatesState).toBe(false);
    expect(blocked.nextState.workingDir['app.txt']).toBe('dirty-local');
  });

  it('aborts merge when an untracked file would be overwritten', () => {
    let s = createInitialRepoState({ 'a.txt': 'v1' });
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'new.txt': 'from-feature' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'add new.txt']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'new.txt': 'local-untracked' } };

    const blocked = gitMerge(s, ['feature']);
    expect(blocked.output.exitCode).toBe(1);
    expect(blocked.mutatesState).toBe(false);
    expect(blocked.nextState.workingDir['new.txt']).toBe('local-untracked');
  });
});
