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
});
