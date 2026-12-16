import type { Rec } from './model';

/** Latest change of any kind, including a packing tick. */
export const stamp = (r: Rec) =>
  r.kind === 'packing' && r.doneAt && r.doneAt > r.updatedAt ? r.doneAt : r.updatedAt;

export interface MergeResult {
  put: Rec[];
  added: number;
  updated: number;
  /** Changed on both phones; the newer version was kept. */
  conflicts: Rec[];
}

const canonical = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x);

export function mergeRecords(local: Rec[], incoming: Rec[], synced: Record<string, string>): MergeResult {
  const byId = new Map(local.map((r) => [r.id, r]));
  const out: MergeResult = { put: [], added: 0, updated: 0, conflicts: [] };
  for (const theirs of incoming) {
    const mine = byId.get(theirs.id);
    if (!mine) {
      out.put.push(theirs);
      if (!theirs.deletedAt) out.added++;
      continue;
    }
    if (canonical(mine) === canonical(theirs)) continue;
    // The record body comes from the newer edit; a packing tick is merged on its own clock.
    let merged: Rec = theirs.updatedAt > mine.updatedAt ? theirs : mine;
    if (mine.kind === 'packing' && theirs.kind === 'packing') {
      const tick = (theirs.doneAt ?? '') > (mine.doneAt ?? '') ? theirs : mine;
      merged = { ...(merged as typeof mine), done: tick.done, doneAt: tick.doneAt };
    }
    const base = synced[theirs.id];
    const mineChanged = !base || stamp(mine) > base;
    const theirsChanged = !base || stamp(theirs) > base;
    const tickOnly = canonical(merged) !== canonical(mine) && canonical(merged) !== canonical(theirs);
    if (base && mineChanged && theirsChanged && !tickOnly) out.conflicts.push(merged);
    if (canonical(merged) !== canonical(mine)) {
      out.put.push(merged);
      out.updated++;
    }
  }
  return out;
}
