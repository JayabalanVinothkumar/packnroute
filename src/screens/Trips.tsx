import { useState } from 'react';
import { useRecords } from '../data';
import { t } from '../lib/i18n';
import { CURRENCIES, type Trip } from '../lib/model';
import { make, removeTrip, save, update } from '../lib/store';
import { addDays, deviceZone, diffDays, fmtRange, nowIn } from '../lib/util';
import { duplicateTrip, tripFromTemplate, createExampleTrip } from '../lib/trips';
import { FormSheet, NotSet, Screen, go, type Field, type Values } from '../ui';
import InstallHint from './InstallHint';

export function countdown(trip: Trip) {
  if (!trip.startDate) return undefined;
  const today = nowIn(trip.timeZone).date;
  const n = diffDays(today, trip.startDate);
  if (n > 1) return t('in {n} days', { n });
  if (n === 1) return t('tomorrow');
  if (today <= (trip.endDate || trip.startDate)) return t('happening now');
  return t('finished');
}

export function TripForm({ trip, onClose }: { trip?: Trip; onClose: () => void }) {
  const travellers = useRecords('traveller');
  const templates = useRecords('template').filter((x) => x.type === 'trip');
  const stops = useRecords('stop', trip?.id);
  const fields: Field[] = [
    { key: 'name', label: t('Trip name'), required: true },
    { key: 'place', label: t('Place'), type: 'place' },
    { key: 'startDate', label: t('Start date'), type: 'date' },
    { key: 'endDate', label: t('End date'), type: 'date' },
    { key: 'travellerIds', label: t('Travellers'), type: 'multi', options: travellers.map((x) => [x.id, x.name]) },
    { key: 'homeCurrency', label: t('Currency'), type: 'select', options: CURRENCIES.map((c) => [c, c]) },
    ...(!trip && templates.length ? [{ key: 'templateId', label: t('Start from a saved trip'), type: 'select' as const, options: [['', t('None')], ...templates.map((x) => [x.id, x.name])] as [string, string][] }] : []),
  ];
  const initial: Values = trip ? { ...trip } : { travellerIds: travellers.map((x) => x.id), homeCurrency: localStorage.getItem('pnr-currency') || 'EUR' };
  return (
    <FormSheet title={trip ? t('Edit trip') : t('New trip')} fields={fields} initial={initial} onClose={onClose}
      onDelete={trip ? async () => { await removeTrip(trip.id, trip.name); go('/'); } : undefined}
      onSave={async (v) => {
        const { templateId, address: _address, ...d } = v;
        if (d.startDate && d.endDate && d.endDate < d.startDate) d.endDate = d.startDate;
        d.travellerIds ??= [];
        if (trip) {
          await update(trip, d as Partial<Trip>);
          if (trip.startDate && d.startDate && d.startDate !== trip.startDate && stops.some((s) => s.date) &&
            confirm(t('Move the itinerary stops together with the new start date?'))) {
            const delta = diffDays(trip.startDate, d.startDate);
            for (const s of stops) if (s.date) await update(s, { date: addDays(s.date, delta) });
          }
        } else {
          const created = make('trip', { ...(d as any), rates: {}, timeZone: deviceZone() });
          await save(created);
          const tpl = templates.find((x) => x.id === templateId);
          if (tpl) await tripFromTemplate(created, tpl);
          go(`/trip/${created.id}`);
        }
      }} />
  );
}

export default function Trips() {
  const trips = useRecords('trip');
  const travellers = useRecords('traveller');
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const sorted = [...trips].sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999'));
  const active = sorted.filter((x) => !x.archived), archived = sorted.filter((x) => x.archived);
  const card = (trip: Trip) => (
    <article key={trip.id} className="card">
      <a className="cardlink" href={`#/trip/${trip.id}`}>
        <h2>{trip.name}{trip.example && <span className="tag">{t('Example')}</span>}</h2>
        <p>{fmtRange(trip.startDate, trip.endDate) ?? <>{t('Dates')}: <NotSet /></>}</p>
        <p>{trip.place ?? <>{t('Place')}: <NotSet /></>}</p>
        <p className="count">{countdown(trip)}</p>
      </a>
      <div className="row">
        <button onClick={() => duplicateTrip(trip)}>{t('Duplicate')}</button>
        <button onClick={() => update(trip, { archived: !trip.archived })}>{trip.archived ? t('Restore') : t('Archive')}</button>
        <button className="danger" onClick={() => removeTrip(trip.id, trip.name)}>{t('Delete')}</button>
      </div>
    </article>
  );
  return (
    <Screen title="packnroute" actions={<><a className="iconbtn" href="#/import" aria-label={t('Import')}>📥</a><a className="iconbtn" href="#/settings" aria-label={t('Settings')}>⚙️</a></>}>
      <InstallHint />
      {!travellers.length && <p className="notice">{t('Start by adding who travels:')} <a href="#/settings">{t('Add travellers')}</a></p>}
      {active.map(card)}
      {!trips.length && (
        <div className="empty">
          <p>{t('No trips yet.')}</p>
          <button onClick={createExampleTrip}>{t('Add example trip')}</button>
        </div>
      )}
      {!!archived.length && <button className="link" onClick={() => setShowArchived(!showArchived)}>{t('Archived')} ({archived.length})</button>}
      {showArchived && archived.map(card)}
      <button className="fab" onClick={() => setCreating(true)}>＋ {t('Trip')}</button>
      {creating && <TripForm onClose={() => setCreating(false)} />}
    </Screen>
  );
}
