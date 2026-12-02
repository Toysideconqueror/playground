export interface HistoryState<T> {
  past: T[];
  present: T;
  maxDepth: number;
}

const DEFAULT_MAX_DEPTH = 50;

export function createHistory<T>(initial: T, maxDepth = DEFAULT_MAX_DEPTH): HistoryState<T> {
  return {
    past: [],
    present: initial,
    maxDepth,
  };
}

export function pushHistory<T>(history: HistoryState<T>, next: T): HistoryState<T> {
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > history.maxDepth
      ? nextPast.slice(nextPast.length - history.maxDepth)
      : nextPast;

  return {
    past: trimmedPast,
    present: next,
    maxDepth: history.maxDepth,
  };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) {
    return history;
  }
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    maxDepth: history.maxDepth,
  };
}

export function resetHistory<T>(initial: T, maxDepth = DEFAULT_MAX_DEPTH): HistoryState<T> {
  return createHistory(initial, maxDepth);
}
