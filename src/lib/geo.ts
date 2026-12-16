import { getLocal, setLocal } from './db';

export interface Place { name: string; address: string; lat: number; lon: number }

let last = 0;
/** OpenStreetMap Nominatim: on button press only (no search-as-you-type), at most 1 request per second, cached. */
export async function searchPlace(q: string): Promise<Place[]> {
  const k = 'geo:' + q.trim().toLowerCase();
  const cached = await getLocal<Place[]>(k);
  if (cached) return cached;
  if (!navigator.onLine) throw new Error('Search needs a connection.');
  const wait = last + 1100 - Date.now();
  last = Date.now() + Math.max(wait, 0);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=en&q=${encodeURIComponent(q.trim())}`);
  if (!res.ok) throw new Error('Search is unavailable right now.');
  const out = ((await res.json()) as any[]).map((r) => ({
    name: r.name || String(r.display_name).split(',')[0], address: r.display_name, lat: Number(r.lat), lon: Number(r.lon),
  }));
  await setLocal(k, out);
  return out;
}

export interface Leg { km: number; minutes?: number; road: boolean }
type P = { lat: number; lon: number };

export function straightKm(a: P, b: P) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Road distance and drive time from the free OSRM demo server; straight line (labelled) when unavailable. */
export async function leg(a: P, b: P): Promise<Leg> {
  const k = `leg:${a.lat.toFixed(5)},${a.lon.toFixed(5)}>${b.lat.toFixed(5)},${b.lon.toFixed(5)}`;
  const cached = await getLocal<Leg>(k);
  if (cached) return cached;
  if (navigator.onLine) {
    try {
      const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`);
      const route = res.ok ? (await res.json()).routes?.[0] : undefined;
      if (route) {
        const out = { km: route.distance / 1000, minutes: Math.round(route.duration / 60), road: true };
        await setLocal(k, out);
        return out;
      }
    } catch { /* fall through */ }
  }
  return { km: straightKm(a, b), road: false };
}
