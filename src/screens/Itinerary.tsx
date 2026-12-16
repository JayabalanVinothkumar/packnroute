import { memo, useEffect, useMemo, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useRecords, useTripTravellers } from '../data';
import { t } from '../lib/i18n';
import { CURRENCIES, type Stop, type Trip } from '../lib/model';
import { addPacking, make, remove, save, update } from '../lib/store';
import { dayRange, fmtDay, fmtMoney, parseMoney, safeUrl, slug } from '../lib/util';
import { describe, getForecast, suggestions, type DayWeather, type Forecast } from '../lib/weather';
import { placeMove } from '../lib/order';
import { FormSheet, NotSet, Screen, type Field } from '../ui';

const NODATE = 'unscheduled';

function StopForm({ trip, stop, date, days, onClose }: { trip: Trip; stop?: Stop; date?: string; days: string[]; onClose: () => void }) {
  const stops = useRecords('stop', trip.id);
  const fields: Field[] = [
    { key: 'title', label: t('Title'), required: true },
    { key: 'date', label: t('Day'), type: 'select', options: [['', t('Unscheduled')], ...days.map((d) => [d, fmtDay(d)] as [string, string])] },
    { key: 'time', label: t('Time'), type: 'time' },
    { key: 'place', label: t('Place'), type: 'place' },
    { key: 'notes', label: t('Notes'), type: 'textarea' },
    { key: 'costText', label: t('Cost'), type: 'decimal' },
    { key: 'currency', label: t('Currency'), type: 'select', options: CURRENCIES.map((c) => [c, c]) },
    { key: 'bookingUrl', label: t('Booking link'), type: 'url' },
    { key: 'openToVote', label: t('Open to vote in kid mode'), type: 'checkbox' },
  ];
  return (
    <FormSheet title={stop ? t('Edit stop') : t('New stop')} fields={fields} onClose={onClose}
      initial={{ ...stop, date: stop?.date ?? date ?? '', currency: stop?.cost?.currency ?? trip.homeCurrency, costText: stop?.cost ? String(stop.cost.amountMinor / 100) : '' }}
      onDelete={stop ? () => remove([stop], t('Stop deleted')) : undefined}
      onSave={async (v) => {
        const { costText, currency, ...d } = v;
        const data = { ...d, cost: parseMoney(costText ?? '', currency) } as Partial<Stop>;
        if (stop) await update(stop, { ...data, ...(data.date !== stop.date ? { rank: lastRank(stops, data.date) } : {}) });
        else await save(make('stop', { ...(data as Stop), tripId: trip.id, rank: lastRank(stops, data.date) }));
      }} />
  );
}
const lastRank = (stops: Stop[], date?: string) => Math.max(0, ...stops.filter((s) => s.date === date).map((s) => s.rank)) + 1;

const Card = memo(function Card({ stop, votes, onEdit }: { stop: Stop; votes: string; onEdit: (s: Stop) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id });
  const url = safeUrl(stop.bookingUrl);
  return (
    <li ref={setNodeRef} className={'stop' + (isDragging ? ' dragging' : '')} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button className="handle no-print" {...attributes} {...listeners} aria-label={t('Drag to move')}>≡</button>
      <button className="body" onClick={() => onEdit(stop)}>
        <strong><span className="time">{stop.time ?? '--:--'}</span> {stop.title}</strong>
        <span>{stop.place ?? <>{t('Place')}: <NotSet /></>}</span>
        <span>{t('Cost')}: {stop.cost ? fmtMoney(stop.cost) : <NotSet />}</span>
        {stop.notes && <span className="muted">{stop.notes}</span>}
        {votes && <span>{votes}</span>}
      </button>
      {url && <a className="iconbtn no-print" href={url} target="_blank" rel="noreferrer" aria-label={t('Open booking')}>🔗</a>}
    </li>
  );
});

function Day({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <ol ref={setNodeRef} className={'stops' + (isOver ? ' over' : '')}>{children}</ol>;
}

/** Forecast per day, taken at that day's first located stop, else the trip's place. */
function useForecasts(days: string[], stops: Stop[], trip: Trip) {
  const points = days.map((d) => {
    const s = stops.find((x) => x.date === d && x.lat !== undefined);
    const lat = s?.lat ?? trip.lat, lon = s?.lon ?? trip.lon;
    return lat !== undefined && lon !== undefined ? { d, lat, lon } : undefined;
  });
  const key = JSON.stringify(points);
  const [data, setData] = useState<{ wx: Record<string, DayWeather>; asOf?: number }>({ wx: {} });
  const [online, setOnline] = useState(0);
  useEffect(() => { const on = () => setOnline((n) => n + 1); addEventListener('online', on); return () => removeEventListener('online', on); }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      const wx: Record<string, DayWeather> = {};
      const cache = new Map<string, Forecast | undefined>();
      let asOf: number | undefined;
      for (const p of points) {
        if (!p) continue;
        const k = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
        if (!cache.has(k)) cache.set(k, await getForecast(p.lat, p.lon));
        const f = cache.get(k);
        if (f?.days[p.d]) { wx[p.d] = f.days[p.d]; asOf = Math.min(asOf ?? f.fetchedAt, f.fetchedAt); }
      }
      if (alive) setData({ wx, asOf });
    })();
    return () => { alive = false; };
  }, [key, online]);
  return { ...data, hasPlace: points.some(Boolean) };
}

export default function Itinerary({ trip }: { trip: Trip }) {
  const all = useRecords('stop', trip.id);
  const travellers = useTripTravellers(trip);
  const packing = useRecords('packing', trip.id);
  const dismissed = useRecords('dismissal', trip.id);
  const votes = useRecords('vote', trip.id);
  const tally = (id: string) => (['up', 'down'] as const).map((v) => {
    const names = votes.filter((x) => x.stopId === id && x.value === v).map((x) => travellers.find((p) => p.id === x.travellerId)?.name).filter(Boolean);
    return names.length ? `${v === 'up' ? '👍' : '👎'} ${names.join(', ')}` : '';
  }).filter(Boolean).join('  ');
  const [edit, setEdit] = useState<{ stop?: Stop; date?: string }>();
  const onEdit = useMemo(() => (stop: Stop) => setEdit({ stop }), []);
  const stops = [...all].sort((a, b) => a.rank - b.rank || (a.time ?? '').localeCompare(b.time ?? ''));
  const days = [...new Set([...dayRange(trip.startDate, trip.endDate), ...stops.flatMap((s) => (s.date ? [s.date] : []))])].sort();
  const columns = [...days, NODATE];
  const inCol = (c: string) => stops.filter((s) => (s.date ?? NODATE) === c);
  const { wx, asOf, hasPlace } = useForecasts(days, stops, trip);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const moved = stops.find((s) => s.id === active.id);
    if (!moved) return;
    const target = stops.find((s) => s.id === over.id);
    const col = target ? target.date ?? NODATE : String(over.id);
    const patch = placeMove(inCol(col), moved, target);
    update(moved, { ...patch, date: col === NODATE ? undefined : col });
  };

  const have = new Set(packing.map((p) => `${p.travellerId}|${slug(p.name)}`));
  const skip = new Set(dismissed.map((d) => d.name));
  const ideas = suggestions(Object.values(wx)).filter((s) => !skip.has(s.item.name) && travellers.some((x) => !have.has(`${x.id}|${slug(s.item.name)}`)));

  return (
    <Screen title={t('Plan')} back={`/trip/${trip.id}`} actions={<>
      <a className="iconbtn" href={`#/trip/${trip.id}/map`} aria-label={t('Map')}>🗺️</a>
      <button className="iconbtn" onClick={() => print()} aria-label={t('Print')}>🖨️</button></>}>
      <h2 className="print-only">{trip.name}</h2>
      {!!ideas.length && (
        <section className="notice no-print">
          <strong>{t('Weather suggestions for packing')}</strong>
          <ul className="list">{ideas.map((s) => (
            <li key={s.item.name} className="row between">
              <span>{s.item.name} <span className="muted">({s.reason})</span></span>
              <span className="row">
                <button onClick={() => addPacking(trip.id, travellers.map((x) => x.id), [s.item])}>{t('Add')}</button>
                <button onClick={() => save(make('dismissal', { id: `ds:${trip.id}:${slug(s.item.name)}`, tripId: trip.id, name: s.item.name }))}>{t('Ignore')}</button>
              </span>
            </li>))}
          </ul>
        </section>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
        {columns.map((c) => {
          const items = inCol(c);
          if (c === NODATE && !items.length && days.length) return null;
          const w = wx[c];
          return (
            <section key={c} className="day">
              <header className="row between">
                <h3>{c === NODATE ? t('Unscheduled') : fmtDay(c)}</h3>
                {c !== NODATE && (w
                  ? <span className="wx" title={describe(w.code)[1]}>{describe(w.code)[0]} {describe(w.code)[1]} {Math.round(w.min)}° / {Math.round(w.max)}°</span>
                  : <span className="wx muted">{hasPlace ? t('No forecast yet') : t('Place not set')}</span>)}
              </header>
              <SortableContext items={items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <Day id={c}>
                  {items.map((s) => <Card key={s.id} stop={s} votes={tally(s.id)} onEdit={onEdit} />)}
                  {!items.length && <li className="muted empty-day">{t('No stops yet')}</li>}
                </Day>
              </SortableContext>
              <button className="link no-print" onClick={() => setEdit({ date: c === NODATE ? '' : c })}>＋ {t('Add stop')}</button>
            </section>
          );
        })}
      </DndContext>
      {!!Object.keys(wx).length && <p className="muted small">{t('Weather data by')} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>{asOf ? ` · ${t('updated')} ${new Date(asOf).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</p>}
      <button className="fab no-print" onClick={() => setEdit({ date: days[0] })}>＋ {t('Stop')}</button>
      {edit && <StopForm trip={trip} stop={edit.stop} date={edit.date} days={days} onClose={() => setEdit(undefined)} />}
    </Screen>
  );
}
