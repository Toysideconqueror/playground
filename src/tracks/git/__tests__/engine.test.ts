import { describe, it, expect } from 'vitest';
import { gitEngine } from '../engine';

describe('gitEngine', () => {
  it('provides sandbox state, branch-aware prompt, command execution, and Tab completions', () => {
    const s = gitEngine.createSandboxState();
    expect(gitEngine.getPrompt(s)).toBe('~/repo (main) $');
    expect(gitEngine.getCompletions(s, 'git ch')).toContain('git checkout');
    expect(gitEngine.getCompletions(s, 'git ch')).toContain('git cherry-pick');

    const unknown = gitEngine.execute(s, 'git foobar');
    expect(unknown.output.exitCode).toBe(1);
    expect(unknown.mutatesState).toBe(false);
    expect(unknown.output.lines[0].text).toContain('is not a git command');
  });

  it('redirects stdout for non-echo commands and rejects malformed shell syntax cleanly', () => {
    let s = gitEngine.createSandboxState();

    const copyRes = gitEngine.execute(s, 'cat README.md > copy.md');
    expect(copyRes.output.exitCode).toBe(0);
    expect(copyRes.mutatesState).toBe(true);
    expect(copyRes.nextState.workingDir['copy.md']).toBe(s.workingDir['README.md']);
    s = copyRes.nextState;

    const logRes = gitEngine.execute(s, 'git log --oneline > history.txt');
    expect(logRes.output.exitCode).toBe(0);
    expect(logRes.mutatesState).toBe(true);
    expect(logRes.nextState.workingDir['history.txt']).toContain('feat: add index.html');

    const unclosed = gitEngine.execute(s, 'git commit -m "unclosed');
    expect(unclosed.output.exitCode).toBe(1);
    expect(unclosed.mutatesState).toBe(false);

    const dangling = gitEngine.execute(s, 'echo hi >');
    expect(dangling.output.exitCode).toBe(1);
    expect(dangling.mutatesState).toBe(false);
  });
});
