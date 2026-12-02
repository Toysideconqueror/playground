import type { TrackId } from './types';

const STORAGE_PREFIX = 'git-playground:progress:';
const memoryFallback = new Map<TrackId, string[]>();

function keyFor(trackId: TrackId): string {
  return `${STORAGE_PREFIX}${trackId}`;
}

export function loadCompletedChallenges(trackId: TrackId): string[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(keyFor(trackId));
  } catch {
    return memoryFallback.get(trackId) ?? [];
  }

  if (!raw) {
    memoryFallback.delete(trackId);
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      memoryFallback.delete(trackId);
      return [];
    }
    const valid = parsed.filter((item): item is string => typeof item === 'string');
    memoryFallback.set(trackId, valid);
    return valid;
  } catch {
    memoryFallback.delete(trackId);
    return [];
  }
}

export function markChallengeCompleted(trackId: TrackId, challengeId: string): string[] {
  const existing = loadCompletedChallenges(trackId);
  const next = existing.includes(challengeId) ? existing : [...existing, challengeId];
  memoryFallback.set(trackId, next);
  try {
    localStorage.setItem(keyFor(trackId), JSON.stringify(next));
  } catch {
    // Gracefully degrade to in-memory session state when storage is blocked/full
  }
  return next;
}

export function resetTrackProgress(trackId: TrackId): void {
  memoryFallback.delete(trackId);
  try {
    localStorage.removeItem(keyFor(trackId));
  } catch {
    // Ignore storage access errors
  }
}
