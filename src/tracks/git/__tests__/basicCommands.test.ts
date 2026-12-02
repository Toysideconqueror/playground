import { describe, it, expect } from 'vitest';
import { createEmptyGitState, createInitialRepoState, getHeadCommitId } from '../refs';
import { gitInit, gitAdd, gitStatus, gitCommit, gitRestore, gitDiff, gitLog } from '../basicCommands';

describe('basicCommands', () => {
  it('supports full init -> add -> status -> commit -> log lifecycle', () => {
    let s = createEmptyGitState(false);
    expect(gitStatus(s).output.lines[0].text).toContain('not a git repository');

    s = gitInit(s).nextState;
    expect(s.initialized).toBe(true);

    s = { ...s, workingDir: { 'hello.txt': 'hi' } };
    expect(gitStatus(s).output.lines.map((l) => l.text).join('\n')).toContain('Untracked files');

    s = gitAdd(s, ['hello.txt']).nextState;
    expect(gitStatus(s).output.lines.map((l) => l.text).join('\n')).toContain('new file:   hello.txt');

    const commitRes = gitCommit(s, ['-m', 'feat: add hello']);
    expect(commitRes.output.exitCode).toBe(0);
    s = commitRes.nextState;
    expect(s.commitOrder).toHaveLength(1);
    expect(s.branches.main).toBe(s.commitOrder[0]);

    const logRes = gitLog(s, ['--oneline']);
    expect(logRes.output.lines[0].text).toContain('feat: add hello');
  });

  it('supports git restore, git restore --staged, and git diff', () => {
    let s = createInitialRepoState({ 'app.js': 'line1' });
    s = { ...s, workingDir: { 'app.js': 'line1\nline2' } };

    const diffRes = gitDiff(s, []);
    expect(diffRes.output.lines.some((l) => l.kind === 'diff-add' && l.text.includes('line2'))).toBe(true);

    s = gitAdd(s, ['.']).nextState;
    s = gitRestore(s, ['--staged', 'app.js']).nextState;
    expect(s.stagingArea['app.js']).toBe('line1');
    expect(s.workingDir['app.js']).toBe('line1\nline2');

    s = gitRestore(s, ['app.js']).nextState;
    expect(s.workingDir['app.js']).toBe('line1');
  });

  it('advances only detached HEAD without moving branch pointers when committing in detached HEAD', () => {
    const base = createInitialRepoState({ 'a.txt': '1' });
    const rootId = getHeadCommitId(base)!;
    const s = {
      ...base,
      head: { type: 'detached' as const, commitId: rootId },
      workingDir: { 'a.txt': '2' },
      stagingArea: { 'a.txt': '2' },
    };
    const res = gitCommit(s, ['-m', 'detached commit']);
    expect(res.output.exitCode).toBe(0);
    expect(res.nextState.head.type).toBe('detached');
    expect(res.nextState.branches.main).toBe(rootId);
    expect(getHeadCommitId(res.nextState)).not.toBe(rootId);
  });

  it('does not mutate state on no-op git add and rejects unquoted extra args after -m', () => {
    const base = createInitialRepoState({ 'a.txt': '1' });
    const noopAdd = gitAdd(base, ['.']);
    expect(noopAdd.output.exitCode).toBe(0);
    expect(noopAdd.mutatesState).toBe(false);

    const staged = gitAdd({ ...base, workingDir: { 'a.txt': '2' } }, ['.']).nextState;
    const badCommit = gitCommit(staged, ['-m', 'fix', 'bug']);
    expect(badCommit.output.exitCode).toBe(1);
    expect(badCommit.mutatesState).toBe(false);
    expect(badCommit.output.lines[0].text).toContain('quotes');
  });
});
