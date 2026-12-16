import type { Booking, Doc, PackingItem, Trip } from './model';
import { addDays, diffDays, fmtDay, nowIn } from './util';

export interface Reminder { id: string; text: string; warn?: boolean }

export function documentWarning(d: Doc, trips: Trip[]): string | undefined {
  if (!d.expiresOn) return;
  for (const t of trips) {
    if (t.archived || !t.startDate) continue;
    const end = t.endDate || t.startDate;
    if (end < nowIn(t.timeZone).date) continue;
    if (d.travellerId && !t.travellerIds.includes(d.travellerId)) continue;
    if (d.expiresOn < t.startDate) return `Expires before ${t.name}`;
    if (d.expiresOn <= end) return `Expires during ${t.name}`;
  }
}

export function reminders(trip: Trip, packing: PackingItem[], bookings: Booking[], docs: Doc[], today = nowIn(trip.timeZone).date): Reminder[] {
  const out: Reminder[] = [];
  const open = packing.filter((p) => !p.done).length;
  if (trip.startDate) {
    const n = diffDays(today, trip.startDate);
    const packIn = n - 3;
    if (n >= 0 && n <= 14 && (open || !packing.length)) {
      const what = packing.length ? `${open} item${open === 1 ? '' : 's'} left to pack` : 'No packing list yet';
      out.push({ id: 'pack', warn: n <= 3, text: packIn > 0 ? `Pack in ${packIn} day${packIn === 1 ? '' : 's'} · ${what}` : `Time to pack · ${what}` });
    }
  }
  for (const b of bookings) {
    for (const [date, time, label] of [[b.checkInDate, b.checkInTime, 'Check-in'], [b.checkOutDate, b.checkOutTime, 'Check-out']] as const) {
      if (date === today || date === addDays(today, 1))
        out.push({ id: `${b.id}-${label}`, warn: true, text: `${label} ${date === today ? 'today' : 'tomorrow'}${time ? ` at ${time}` : ''}: ${b.title}` });
    }
  }
  for (const d of docs) {
    const w = documentWarning(d, [trip]);
    if (w) out.push({ id: d.id, warn: true, text: `${d.title}: ${w.toLowerCase().replace(trip.name.toLowerCase(), trip.name)} (${fmtDay(d.expiresOn!)})` });
  }
  return out;
}

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Calendar file so the phone itself raises the alerts, even when the app is closed. Times are floating (local). */
export function ics(trip: Trip, bookings: Booking[]): string {
  const stampNow = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const d = (date: string, time?: string) => date.replace(/-/g, '') + (time ? 'T' + time.replace(':', '') + '00' : '');
  const ev = (id: string, title: string, date: string, time: string | undefined, alarm: string) => [
    'BEGIN:VEVENT', `UID:${id}@packnroute`, `DTSTAMP:${stampNow}`,
    time ? `DTSTART:${d(date, time)}` : `DTSTART;VALUE=DATE:${d(date)}`,
    `SUMMARY:${icsText(title)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`, `TRIGGER:${alarm}`, 'END:VALARM', 'END:VEVENT'];
  const events: string[] = [];
  if (trip.startDate) events.push(...ev(`${trip.id}-pack`, `Pack for ${trip.name}`, addDays(trip.startDate, -3), '18:00', 'PT0M'));
  for (const b of bookings) {
    if (b.checkInDate) events.push(...ev(`${b.id}-in`, `Check-in: ${b.title}`, b.checkInDate, b.checkInTime, b.checkInTime ? '-P1D' : '-PT6H'));
    if (b.checkOutDate) events.push(...ev(`${b.id}-out`, `Check-out: ${b.title}`, b.checkOutDate, b.checkOutTime, b.checkOutTime ? '-PT2H' : 'PT9H'));
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//packnroute//EN', ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
