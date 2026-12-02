import type { TrackId } from './types';

const STORAGE_PREFIX = 'git-playground:progress:';

function keyFor(trackId: TrackId): string {
  return `${STORAGE_PREFIX}${trackId}`;
}

export function loadCompletedChallenges(trackId: TrackId): string[] {
  try {
    const raw = localStorage.getItem(keyFor(trackId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function markChallengeCompleted(trackId: TrackId, challengeId: string): string[] {
  const existing = loadCompletedChallenges(trackId);
  const next = existing.includes(challengeId) ? existing : [...existing, challengeId];
  try {
    localStorage.setItem(keyFor(trackId), JSON.stringify(next));
  } catch {
    // Gracefully degrade in private browsing or quota-exceeded environments
  }
  return next;
}

export function resetTrackProgress(trackId: TrackId): void {
  try {
    localStorage.removeItem(keyFor(trackId));
  } catch {
    // Ignore storage access errors
  }
}
