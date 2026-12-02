import { describe, it, expect } from 'vitest';
import { GIT_CHALLENGES } from '../challenges';
import { gitEngine } from '../engine';

function solve(id: string, commands: string[]) {
  const challenge = GIT_CHALLENGES.find((c) => c.id === id)!;
  let s = challenge.createInitialState();
  expect(challenge.validate(s).passed).toBe(false);
  for (const cmd of commands) {
    const res = gitEngine.execute(s, cmd);
    expect(res.output.exitCode).toBe(0);
    s = res.nextState;
  }
  return challenge.validate(s);
}

describe('GIT_CHALLENGES', () => {
  it('defines all 5 MVP challenges and validates their happy paths', () => {
    expect(GIT_CHALLENGES.map((c) => c.id)).toEqual([
      'first-commit',
      'branch-and-commit',
      'merge-feature',
      'rebase-linear',
      'reset-time-travel',
    ]);

    expect(
      solve('first-commit', [
        'touch hello.txt',
        'echo "Hello Git" > hello.txt',
        'git add hello.txt',
        'git commit -m "add hello"',
      ]).passed
    ).toBe(true);

    expect(
      solve('branch-and-commit', [
        'git switch -c feature',
        'touch feature.js',
        'git add .',
        'git commit -m "feat"',
      ]).passed
    ).toBe(true);

    expect(solve('merge-feature', ['git switch main', 'git merge feature']).passed).toBe(true);

    expect(solve('rebase-linear', ['git switch feature', 'git rebase main']).passed).toBe(true);

    expect(solve('reset-time-travel', ['git reset --mixed HEAD~1']).passed).toBe(true);
  });
});
