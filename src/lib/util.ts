import type { Money } from './model';

export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const slug = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/* Dates are plain "YYYY-MM-DD" strings in the trip's local time. UTC is used only for arithmetic. */
const toUtc = (d: string) => Date.parse(d + 'T00:00:00Z');
export const addDays = (d: string, n: number) => new Date(toUtc(d) + n * 864e5).toISOString().slice(0, 10);
export const diffDays = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 864e5);
export function dayRange(start?: string, end?: string): string[] {
  if (!start) return [];
  const n = Math.min(Math.max(diffDays(start, end || start), 0), 120);
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** Current date and time in a given time zone. */
export function nowIn(timeZone?: string, at = new Date()): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || deviceZone(), year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(at).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export const fmtDay = (d: string, locale = 'en-GB') =>
  new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(toUtc(d));
export const fmtRange = (a?: string, b?: string) =>
  !a ? undefined : !b || a === b ? fmtDay(a) : `${fmtDay(a)} – ${fmtDay(b)}`;
export const fmtMoney = (m: Money) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: m.currency }).format(m.amountMinor / 100);
export function parseMoney(input: string, currency: string): Money | undefined {
  const s = input.trim().replace(/\s/g, '');
  if (!s) return undefined;
  const n = Number(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s.replace(/,/g, ''));
  return Number.isFinite(n) && n >= 0 ? { amountMinor: Math.round(n * 100), currency } : undefined;
}
/** Only ever open web links, never javascript: or data: URLs from imported data. */
export const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined);
