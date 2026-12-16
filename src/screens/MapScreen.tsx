import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useRecords } from '../data';
import { leg, type Leg } from '../lib/geo';
import { t } from '../lib/i18n';
import type { Stop, Trip } from '../lib/model';
import { fmtDay } from '../lib/util';
import { Screen } from '../ui';

type Located = Stop & { lat: number; lon: number };
const duration = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);

export default function MapScreen({ trip }: { trip: Trip }) {
  const all = useRecords('stop', trip.id);
  const [day, setDay] = useState('');
  const stops = all
    .filter((s) => (!day || s.date === day))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.rank - b.rank);
  const located = stops.filter((s): s is Located => s.lat !== undefined && s.lon !== undefined);
  const days = [...new Set(all.flatMap((s) => (s.date ? [s.date] : [])))].sort();
  const key = JSON.stringify(located.map((s) => [s.id, s.lat, s.lon, s.title]));
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const layer = useRef<L.LayerGroup>(null);
  const [legs, setLegs] = useState<Record<number, Leg>>({});

  useEffect(() => {
    map.current = L.map(el.current!, { zoomControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, crossOrigin: true, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current!.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current!, g = layer.current!;
    g.clearLayers();
    located.forEach((s, i) => {
      const popup = document.createElement('div'); // textContent: imported text is never treated as HTML
      popup.textContent = s.title + (s.place ? ` · ${s.place}` : '');
      L.marker([s.lat, s.lon], { icon: L.divIcon({ className: 'pin', html: String(i + 1), iconSize: [30, 30] }) }).bindPopup(popup).addTo(g);
    });
    if (located.length > 1) L.polyline(located.map((s) => [s.lat, s.lon] as [number, number]), { dashArray: '6 6', color: '#1f6f6a' }).addTo(g);
    if (located.length) m.fitBounds(located.map((s) => [s.lat, s.lon] as [number, number]), { padding: [30, 30], maxZoom: 13 });
    else if (trip.lat !== undefined) m.setView([trip.lat, trip.lon!], 10);
    else m.setView([51.2, 10.4], 5);

    let alive = true;
    setLegs({});
    (async () => {
      for (let i = 1; i < located.length && alive; i++) {
        const l = await leg(located[i - 1], located[i]);
        if (alive) setLegs((old) => ({ ...old, [i]: l }));
      }
    })();
    return () => { alive = false; };
  }, [key]);

  return (
    <Screen title={t('Map')} back={`/trip/${trip.id}/plan`}>
      <select value={day} onChange={(e) => setDay(e.target.value)} aria-label={t('Day')}>
        <option value="">{t('All days')}</option>
        {days.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
      </select>
      {!navigator.onLine && <p className="notice">{t('Offline: only map areas you viewed before are shown.')}</p>}
      <div ref={el} className="map" />
      <ol className="list">
        {located.map((s, i) => (
          <li key={s.id}>
            {i > 0 && <p className="muted small">↓ {legs[i] ? legs[i].road
              ? `${legs[i].km.toFixed(legs[i].km < 10 ? 1 : 0)} km · ${duration(legs[i].minutes!)} ${t('by car')}`
              : `${legs[i].km.toFixed(legs[i].km < 10 ? 1 : 0)} km ${t('straight line · drive time not set')}` : '…'}</p>}
            <strong>{i + 1}. {s.title}</strong>{s.place ? ` · ${s.place}` : ''}
          </li>
        ))}
      </ol>
      {stops.length > located.length && <p className="muted">{t('{n} stops have no location. Use Search on the stop.', { n: stops.length - located.length })}</p>}
    </Screen>
  );
}
