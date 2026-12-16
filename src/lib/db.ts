import Dexie, { type Table } from 'dexie';
import type { Attachment, Rec } from './model';

export interface KV { key: string; value: unknown }

class DB extends Dexie {
  records!: Table<Rec, string>;
  attachments!: Table<Attachment, string>;
  /** This phone only: settings, forecast, routes, last-synced stamps. Never shared. */
  local!: Table<KV, string>;
  constructor() {
    super('packnroute'); // unique name: other apps share the github.io origin
    this.version(1).stores({ records: 'id, kind, tripId', attachments: 'id', local: 'key' });
  }
}
export const db = new DB();

export const getLocal = async <T>(key: string) => (await db.local.get(key))?.value as T | undefined;
export const setLocal = (key: string, value: unknown) => db.local.put({ key, value });
