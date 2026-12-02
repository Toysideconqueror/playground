import type { AnyLearningTrack, LearningTrack, TrackId } from './types';

const registry = new Map<TrackId, AnyLearningTrack>();

export function registerTrack<TState>(track: LearningTrack<TState>): void {
  registry.set(track.id, track);
}

export function getTrack(id: TrackId): AnyLearningTrack | undefined {
  return registry.get(id);
}

export function listTracks(): AnyLearningTrack[] {
  return Array.from(registry.values());
}

export function clearTrackRegistry(): void {
  registry.clear();
}
