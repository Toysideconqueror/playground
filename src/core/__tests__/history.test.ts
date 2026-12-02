import { describe, it, expect } from 'vitest';
import { createHistory, pushHistory, undoHistory, resetHistory } from '../history';

describe('history', () => {
  it('pushes states, caps maxDepth, undoes, and resets cleanly', () => {
    let h = createHistory(1, 2);
    h = pushHistory(h, 2);
    h = pushHistory(h, 3);
    h = pushHistory(h, 4);
    expect(h.present).toBe(4);
    expect(h.past).toEqual([2, 3]);
    h = undoHistory(h);
    expect(h.present).toBe(3);
    expect(h.past).toEqual([2]);
    h = undoHistory(undoHistory(h));
    expect(h.present).toBe(2);
    expect(h.past).toEqual([]);
    const r = resetHistory(10, 5);
    expect(r).toEqual({ past: [], present: 10, maxDepth: 5 });
  });
});
