import { db, getLocal } from './db';
import { mergeRecords, type MergeResult } from './merge';
import type { Rec } from './model';
import { markSynced } from './store';

export interface Payload {
  app: 'packnroute';
  version: 1;
  records: Rec[];
  attachments?: { id: string; fileName: string; mimeType: string; updatedAt: string; data: string }[];
}

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const url64 = (b: Uint8Array) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unurl64 = (s: string) => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'));

const pipe = async (bytes: Uint8Array, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());

/* ---- optional passphrase (AES-GCM, key from PBKDF2) ---- */
async function key(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 250_000, hash: 'SHA-256' }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** "p1.<data>" is compressed; "e1.<salt>.<iv>.<data>" is compressed and encrypted. */
export async function encode(p: Payload, passphrase?: string): Promise<string> {
  const zipped = await pipe(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('gzip'));
  if (!passphrase) return 'p1.' + url64(zipped);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(passphrase, salt), zipped as BufferSource));
  return `e1.${url64(salt)}.${url64(iv)}.${url64(enc)}`;
}

export const needsPassphrase = (text: string) => extract(text).startsWith('e1.');
/** Accepts a bare code, a whole share link or the contents of a file. */
export function extract(text: string): string {
  const s = text.trim();
  const i = s.indexOf('#/import/');
  return (i >= 0 ? s.slice(i + 9) : s).trim();
}

export async function decode(text: string, passphrase?: string): Promise<Payload> {
  const [v, ...parts] = extract(text).split('.');
  let zipped: Uint8Array;
  if (v === 'p1') zipped = unurl64(parts[0]);
  else if (v === 'e1') {
    if (!passphrase) throw new Error('This share is protected. Enter the passphrase.');
    const [salt, iv, data] = parts.map(unurl64);
    try {
      zipped = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await key(passphrase, salt), data as BufferSource));
    } catch { throw new Error('Wrong passphrase.'); }
  } else throw new Error('This is not a packnroute share.');
  const p = JSON.parse(new TextDecoder().decode(await pipe(zipped, new DecompressionStream('gzip')))) as Payload;
  if (p.app !== 'packnroute' || !Array.isArray(p.records)) throw new Error('This is not a packnroute share.');
  if (p.version !== 1) throw new Error('This share comes from a newer version. Update the app first.');
  return p;
}

/** Records of one trip (or everything). Deleted records travel too, so deletes are not undone by a merge. */
export async function collect(tripId: string | undefined, withFiles: boolean): Promise<Payload> {
  const all = await db.records.toArray();
  let records = all;
  if (tripId) {
    const trip = all.find((r) => r.id === tripId);
    if (!trip || trip.kind !== 'trip') throw new Error('Trip not found');
    const ids = new Set(trip.travellerIds);
    for (const r of all) if (r.tripId === tripId && (r.kind === 'packing' || r.kind === 'expense' || r.kind === 'vote')) ids.add(r.kind === 'expense' ? r.paidBy : r.travellerId);
    records = all.filter((r) => r.id === tripId || r.tripId === tripId || (r.kind === 'traveller' && ids.has(r.id)) ||
      // Personal documents travel only in the file, never in a link.
      (withFiles && r.kind === 'document' && (!r.travellerId || ids.has(r.travellerId))));
  }
  if (!withFiles) records = records.filter((r) => r.kind !== 'document').map((r) => (r.kind === 'booking' ? { ...r, attachmentIds: [] } : r));
  const p: Payload = { app: 'packnroute', version: 1, records };
  if (withFiles) {
    const wanted = new Set(records.flatMap((r) => (r.kind === 'booking' || r.kind === 'document') && !r.deletedAt ? r.attachmentIds : []));
    p.attachments = [];
    for (const a of await db.attachments.bulkGet([...wanted])) {
      if (a) p.attachments.push({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, updatedAt: a.updatedAt, data: toB64(new Uint8Array(await a.blob.arrayBuffer())) });
    }
  }
  return p;
}

export async function apply(p: Payload): Promise<MergeResult> {
  const incoming = p.records.filter((r) => r && typeof r.id === 'string' && typeof r.kind === 'string' && typeof r.updatedAt === 'string');
  const local = await db.records.toArray();
  // A link carries no attachments: keep the ones this phone already has.
  if (!p.attachments) {
    const mine = new Map(local.map((r) => [r.id, r]));
    for (let i = 0; i < incoming.length; i++) {
      const r = incoming[i], m = mine.get(r.id);
      if (r.kind === 'booking' && m?.kind === 'booking') incoming[i] = { ...r, attachmentIds: m.attachmentIds };
    }
  }
  const result = mergeRecords(local, incoming, (await getLocal<Record<string, string>>('synced')) ?? {});
  await db.transaction('rw', db.records, db.attachments, async () => {
    await db.records.bulkPut(result.put);
    for (const a of p.attachments ?? []) {
      await db.attachments.put({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, updatedAt: a.updatedAt, size: fromB64(a.data).length, blob: new Blob([fromB64(a.data)], { type: a.mimeType }) });
    }
  });
  await markSynced(incoming);
  return result;
}
