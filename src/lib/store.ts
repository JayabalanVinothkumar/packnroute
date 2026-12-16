import { db, getLocal, setLocal } from './db';
import type { Kind, OfKind, PackingItem, Rec, TemplateItem } from './model';
import { nowIso, slug, uid } from './util';

export function deviceId() {
  let id = localStorage.getItem('pnr-device');
  if (!id) localStorage.setItem('pnr-device', (id = uid()));
  return id;
}

export function make<K extends Kind>(kind: K, data: Omit<OfKind<K>, 'kind' | 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> & { id?: string }): OfKind<K> {
  const at = nowIso();
  return { ...data, kind, id: data.id ?? uid(), createdAt: at, updatedAt: at, updatedBy: deviceId() } as unknown as OfKind<K>;
}
export const touch = <T extends Rec>(r: T, patch: Partial<T> = {}): T =>
  ({ ...r, ...patch, updatedAt: nowIso(), updatedBy: deviceId() });

export const save = (...recs: Rec[]) => db.records.bulkPut(recs);
export const update = <T extends Rec>(r: T, patch: Partial<T>) => save(touch(r, patch));

/* ---- delete with 10 s undo ---- */
type Undo = { message: string; run: () => Promise<unknown> };
let listener: (u: Undo) => void = () => {};
export const onUndo = (fn: typeof listener) => { listener = fn; };
export const offerUndo = (message: string, run: Undo['run']) => listener({ message, run });

export async function remove(recs: Rec[], message: string) {
  const at = nowIso();
  await save(...recs.map((r) => touch(r, { deletedAt: at } as Partial<Rec>)));
  offerUndo(message, () => save(...recs.map((r) => touch(r, { deletedAt: undefined } as Partial<Rec>))));
}

export const removeTrip = async (tripId: string, name: string) => {
  const all = await db.records.toArray();
  const trip = all.find((r) => r.id === tripId);
  const mine = all.filter((r) => !r.deletedAt && (r.id === tripId || r.tripId === tripId));
  // The example trip takes its example travellers with it, unless another trip uses them.
  if (trip?.kind === 'trip' && trip.example) {
    const others = new Set(all.flatMap((r) => (r.kind === 'trip' && !r.deletedAt && r.id !== tripId ? r.travellerIds : [])));
    mine.push(...all.filter((r) => r.kind === 'traveller' && !r.deletedAt && trip.travellerIds.includes(r.id) && /^Example /.test(r.name) && !others.has(r.id)));
  }
  await remove(mine, `Deleted “${name}”`);
};

/* ---- packing ---- */
export const packingId = (tripId: string, travellerId: string, name: string) => `pk:${tripId}:${travellerId}:${slug(name)}`;

/** Adds items to each traveller's list; anything already there (same name) is skipped. Returns how many were added. */
export async function addPacking(tripId: string, travellerIds: string[], items: TemplateItem[]) {
  const existing = (await db.records.where('tripId').equals(tripId).toArray()).filter((r): r is PackingItem => r.kind === 'packing');
  const have = new Set(existing.filter((r) => !r.deletedAt).map((r) => `${r.travellerId}|${slug(r.name)}`));
  const usedIds = new Set(existing.map((r) => r.id));
  const out: PackingItem[] = [];
  for (const travellerId of travellerIds) {
    for (const it of items) {
      const key = `${travellerId}|${slug(it.name)}`;
      if (have.has(key)) continue;
      have.add(key);
      // Same ID on both phones for the same item, unless that ID now belongs to a renamed item.
      let id = packingId(tripId, travellerId, it.name);
      const holder = existing.find((r) => r.id === id);
      if (usedIds.has(id) && holder && !holder.deletedAt) id = uid();
      out.push(make('packing', { id, tripId, travellerId, category: it.category, name: it.name.trim(), done: false }));
    }
  }
  if (out.length) await save(...out);
  return out.length;
}

export const toggleDone = (p: PackingItem) => db.records.put({ ...p, done: !p.done, doneAt: nowIso() });

/* ---- attachments ---- */
export async function addAttachment(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error('File is larger than 10 MB');
  const id = uid();
  await db.attachments.put({ id, fileName: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, blob: file, updatedAt: nowIso() });
  return id;
}

export async function markSynced(recs: Rec[]) {
  const s = (await getLocal<Record<string, string>>('synced')) ?? {};
  for (const r of recs) s[r.id] = r.kind === 'packing' && r.doneAt && r.doneAt > r.updatedAt ? r.doneAt : r.updatedAt;
  await setLocal('synced', s);
}
