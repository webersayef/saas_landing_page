// Phase 41 — editor undo/redo history (pure, cap 50 snapshots).
export const HISTORY_CAP = 50;
export function pushHistory(past, snap, cap = HISTORY_CAP) {
  if (past.length && JSON.stringify(past[past.length - 1]) === JSON.stringify(snap)) return past;
  return [...past, snap].slice(-cap);
}
export function undoHistory(past, future, current) {
  if (!past.length) return null;
  return {
    past: past.slice(0, -1),
    future: [current, ...future].slice(0, HISTORY_CAP),
    apply: past[past.length - 1],
  };
}
export function redoHistory(past, future, current) {
  if (!future.length) return null;
  return {
    past: pushHistory(past, current),
    future: future.slice(1),
    apply: future[0],
  };
}
