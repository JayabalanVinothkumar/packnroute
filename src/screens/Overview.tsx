import { useEffect, useState } from 'react';
import { useRecords, useTripTravellers } from '../data';
import { t } from '../lib/i18n';
import type { Trip } from '../lib/model';
import { ics, reminders } from '../lib/reminders';
import { saveAsTemplate } from '../lib/trips';
import { fmtDay, fmtRange, nowIn } from '../lib/util';
import { download, NotSet, orNotSet, Screen } from '../ui';
import { countdown, TripForm } from './Trips';
import ShareSheet from './ShareSheet';

function useClock() {
  const [, set] = useState(0);
  useEffect(() => { const i = setInterval(() => set((n) => n + 1), 60_000); return () => clearInterval(i); }, []);
}

export default function Overview({ trip }: { trip: Trip }) {
  useClock();
  const travellers = useTripTravellers(trip);
  const stops = useRecords('stop', trip.id);
  const packing = useRecords('packing', trip.id);
  const bookings = useRecords('booking', trip.id);
  const budget = useRecords('budget', trip.id);
  const docs = useRecords('document');
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const now = nowIn(trip.timeZone);

  const next = stops
    .filter((s) => s.date && (s.date > now.date || (s.date === now.date && (!s.time || s.time >= now.time))))
    .sort((a, b) => a.date!.localeCompare(b.date!) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.rank - b.rank)[0];
  const rem = reminders(trip, packing, bookings, docs);
  const tasks = [
    ...rem,
    ...(!trip.startDate ? [{ id: 'd', text: t('Set the trip dates') }] : []),
    ...(!bookings.some((b) => b.type === 'hotel') ? [{ id: 'h', text: t('No hotel booking added yet') }] : []),
    ...(!budget.some((b) => b.planned) ? [{ id: 'b', text: t('Budget not set') }] : []),
  ];

  // Notifications are shown when the app is open: once per reminder per day.
  const remKey = rem.map((r) => r.id).join();
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    for (const r of rem) {
      const k = `pnr-notified:${now.date}:${r.id}`;
      if (localStorage.getItem(k)) continue;
      localStorage.setItem(k, '1');
      navigator.serviceWorker?.ready.then((reg) => reg.showNotification(trip.name, { body: r.text, icon: 'icon-192.png', tag: r.id }));
    }
  }, [remKey]);
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'denied'));

  return (
    <Screen title={trip.name} back="/" actions={<button className="iconbtn" onClick={() => setEditing(true)} aria-label={t('Edit trip')}>✏️</button>}>
      <section className="card hero">
        <p className="big">{countdown(trip) ?? <>{t('Dates')}: <NotSet /></>}</p>
        <p>{orNotSet(fmtRange(trip.startDate, trip.endDate))}</p>
        <p>{t('Place')}: {orNotSet(trip.place)}</p>
        <p>{t('Travellers')}: {orNotSet(travellers.map((x) => x.name).join(', '))}</p>
      </section>

      <h3>{t('Next')}</h3>
      {next ? (
        <a className="card cardlink" href={`#/trip/${trip.id}/plan`}>
          <strong>{fmtDay(next.date!)} {next.time ?? ''}</strong> · {next.title}{next.place ? ` · ${next.place}` : ''}
        </a>
      ) : <p className="muted">{t('Nothing planned ahead.')}</p>}

      <h3>{t('Open tasks')}</h3>
      {tasks.length ? <ul className="list">{tasks.map((x) => <li key={x.id} className={'warn' in x && x.warn ? 'warn' : ''}>{x.text}</li>)}</ul>
        : <p className="muted">{t('All done.')}</p>}

      <div className="grid">
        <button onClick={() => setSharing(true)}>📤 {t('Share trip')}</button>
        <a className="btn" href={`#/trip/${trip.id}/bookings`}>🏨 {t('Bookings')}</a>
        <button onClick={() => download(`${trip.name}.ics`, ics(trip, bookings), 'text/calendar')} disabled={!trip.startDate}>📅 {t('Calendar reminders')}</button>
        {perm === 'default' && <button onClick={async () => setPerm(await Notification.requestPermission())}>🔔 {t('Allow notifications')}</button>}
        <button onClick={async () => { const n = prompt(t('Name for the template'), trip.name); if (n?.trim()) { await saveAsTemplate(trip, n.trim()); alert(t('Saved. Choose it when you create a new trip.')); } }}>💾 {t('Save as template')}</button>
      </div>
      {editing && <TripForm trip={trip} onClose={() => setEditing(false)} />}
      {sharing && <ShareSheet trip={trip} onClose={() => setSharing(false)} />}
    </Screen>
  );
}
