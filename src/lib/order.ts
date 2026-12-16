import type { Stop } from './model';

/** New rank for a stop dropped on `target` (or on the empty end of a day). Only the moved stop changes. */
export function placeMove(column: Stop[], moved: Stop, target?: Stop): { rank: number } {
  const sorted = [...column].sort((a, b) => a.rank - b.rank);
  const others = sorted.filter((s) => s.id !== moved.id);
  if (!target) return { rank: (others.at(-1)?.rank ?? 0) + 1 };
  const i = others.findIndex((s) => s.id === target.id);
  // Moving down within a day lands after the target; otherwise before it.
  const from = sorted.findIndex((s) => s.id === moved.id), to = sorted.findIndex((s) => s.id === target.id);
  const at = from >= 0 && from < to ? i + 1 : i;
  const prev = others[at - 1]?.rank, next = others[at]?.rank;
  if (prev === undefined) return { rank: (next ?? 1) - 1 };
  if (next === undefined) return { rank: prev + 1 };
  return { rank: (prev + next) / 2 };
}
