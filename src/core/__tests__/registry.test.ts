import { describe, it, expect, beforeEach } from 'vitest';
import { registerTrack, getTrack, listTracks, clearTrackRegistry } from '../registry';
import type { AnyLearningTrack } from '../types';

describe('registry', () => {
  beforeEach(() => clearTrackRegistry());

  it('registers, retrieves, and lists tracks in insertion order', () => {
    const dummy = { id: 'git', name: 'Git' } as AnyLearningTrack;
    registerTrack(dummy);
    expect(getTrack('git')).toBe(dummy);
    expect(listTracks()).toEqual([dummy]);
    expect(getTrack('python')).toBeUndefined();
  });
});
