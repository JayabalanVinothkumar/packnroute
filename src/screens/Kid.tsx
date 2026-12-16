import { useRef, useState } from 'react';
import { useRecords, useTrip, useTripTravellers } from '../data';
import { t } from '../lib/i18n';
import type { Trip, Vote } from '../lib/model';
import { make, save, toggleDone, update } from '../lib/store';
import { dayRange, fmtDay } from '../lib/util';
import { go } from '../ui';

const EMOJI: Record<string, string> = { Clothes: '👕', Toiletries: '🪥', Health: '💊', Documents: '🎫', Electronics: '🎧', Kids: '🧸', Household: '🏠', Other: '⭐' };

export default function Kid({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  return trip ? <KidView trip={trip} /> : null;
}

function KidView({ trip }: { trip: Trip }) {
  const travellers = useTripTravellers(trip);
  const children = travellers.filter((x) => x.ageGroup !== 'adult');
  const stops = useRecords('stop', trip.id);
  const packing = useRecords('packing', trip.id);
  const votes = useRecords('vote', trip.id);
  const [who, setWho] = useState('');
  const [tab, setTab] = useState<'plan' | 'bag'>('plan');
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const me = children.find((x) => x.id === who) ?? (children.length === 1 ? children[0] : undefined);

  // Grown-ups leave by holding the button for two seconds.
  const stopHold = () => clearTimeout(hold.current);
  const exit = (
    <button className="kid-exit" onPointerDown={() => { hold.current = setTimeout(() => go(`/trip/${trip.id}/more`), 2000); }}
      onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onContextMenu={(e) => e.preventDefault()}>
      🔒 {t('Grown-ups: hold to leave')}
    </button>
  );

  if (!me) return (
    <main className="screen kid">
      <h1>{t('Who are you?')}</h1>
      <div className="grid big">{children.map((x) => <button key={x.id} onClick={() => setWho(x.id)}><span aria-hidden>🙂</span>{x.name}</button>)}</div>
      {!children.length && <p>{t('Add a child to this trip first.')}</p>}
      {exit}
    </main>
  );

  const cast = (stopId: string, value: 'up' | 'down') => {
    const id = `vote:${stopId}:${me.id}`;
    const v = votes.find((x) => x.id === id);
    return v ? update(v, { value: v.value === value ? 'none' : value } as Partial<Vote>)
      : save(make('vote', { id, tripId: trip.id, stopId, travellerId: me.id, value }));
  };
  const days = [...new Set([...dayRange(trip.startDate, trip.endDate), ...stops.flatMap((s) => (s.date ? [s.date] : []))])].sort();
  const mine = packing.filter((p) => p.travellerId === me.id).sort((a, b) => Number(a.done) - Number(b.done) || a.name.localeCompare(b.name));
  const done = mine.filter((p) => p.done).length;

  return (
    <main className="screen kid">
      <h1>{t('Hi, {name}!', { name: me.name })} 🌞</h1>
      <div className="grid">
        <button className={tab === 'plan' ? 'primary' : ''} onClick={() => setTab('plan')}>🗺️ {t('My plan')}</button>
        <button className={tab === 'bag' ? 'primary' : ''} onClick={() => setTab('bag')}>🎒 {t('My bag')}</button>
      </div>
      {tab === 'plan' ? [...days, ''].map((d) => {
        const list = stops.filter((s) => (s.date ?? '') === d).sort((a, b) => a.rank - b.rank);
        if (!list.length) return null;
        return (
          <section key={d}>
            <h2>{d ? fmtDay(d) : t('Some day')}</h2>
            {list.map((s) => {
              const mineVote = votes.find((v) => v.id === `vote:${s.id}:${me.id}`)?.value;
              return (
                <article className="card" key={s.id}>
                  <h3>{s.time ? s.time + ' ' : ''}{s.title}</h3>
                  {s.place && <p>📍 {s.place}</p>}
                  {s.openToVote && (
                    <div className="grid">
                      <button className={'vote' + (mineVote === 'up' ? ' up' : '')} aria-pressed={mineVote === 'up'} aria-label={t('Yes please')} onClick={() => cast(s.id, 'up')}>👍</button>
                      <button className={'vote' + (mineVote === 'down' ? ' down' : '')} aria-pressed={mineVote === 'down'} aria-label={t('No thanks')} onClick={() => cast(s.id, 'down')}>👎</button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        );
      }) : (
        <>
          <p className="big">{mine.length ? (done === mine.length ? '🎉 ' + t('All packed!') : `⭐ ${done} / ${mine.length}`) : t('Nothing to pack yet.')}</p>
          {mine.map((p) => (
            <button key={p.id} className={'kid-item' + (p.done ? ' done' : '')} aria-pressed={p.done} onClick={() => toggleDone(p)}>
              <span aria-hidden>{EMOJI[p.category] ?? '⭐'}</span><span className="name">{p.name}</span><span aria-hidden>{p.done ? '✅' : '⬜'}</span>
            </button>
          ))}
        </>
      )}
      {children.length > 1 && <button onClick={() => setWho('')}>{t('Someone else')}</button>}
      {exit}
    </main>
  );
}
