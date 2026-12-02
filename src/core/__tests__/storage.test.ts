import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadCompletedChallenges, markChallengeCompleted, resetTrackProgress } from '../storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('persists unique completed challenge IDs and resets by track', () => {
    expect(loadCompletedChallenges('git')).toEqual([]);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
    expect(markChallengeCompleted('git', 'merge-feature')).toEqual(['first-commit', 'merge-feature']);
    expect(loadCompletedChallenges('git')).toEqual(['first-commit', 'merge-feature']);
    resetTrackProgress('git');
    expect(loadCompletedChallenges('git')).toEqual([]);
  });

  it('falls back safely when localStorage throws or contains invalid JSON', () => {
    localStorage.setItem('git-playground:progress:git', '{corrupt-json');
    expect(loadCompletedChallenges('git')).toEqual([]);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(loadCompletedChallenges('git')).toEqual([]);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
    expect(markChallengeCompleted('git', 'branch-and-commit')).toEqual([
      'first-commit',
      'branch-and-commit',
    ]);
    expect(loadCompletedChallenges('git')).toEqual(['first-commit', 'branch-and-commit']);
  });
});
