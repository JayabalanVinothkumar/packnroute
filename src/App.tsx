import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DataContext, useTrip } from './data';
import { db } from './lib/db';
import { setLanguage, t } from './lib/i18n';
import type { Trip } from './lib/model';
import { onUndo } from './lib/store';
import Trips from './screens/Trips';
import Overview from './screens/Overview';
import Itinerary from './screens/Itinerary';
import MapScreen from './screens/MapScreen';
import Packing from './screens/Packing';
import Budget from './screens/Budget';
import Bookings from './screens/Bookings';
import Documents from './screens/Documents';
import Settings from './screens/Settings';
import Kid from './screens/Kid';
import More from './screens/More';
import Import from './screens/Import';

export function applyPrefs() {
  const theme = localStorage.getItem('pnr-theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  setLanguage(localStorage.getItem('pnr-lang') || 'en');
}
applyPrefs();

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, '').split('/');
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => { setR(read()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

function UndoToast() {
  const [u, setU] = useState<{ message: string; run: () => Promise<unknown>; n: number }>();
  useEffect(() => onUndo((x) => setU({ ...x, n: Date.now() })), []);
  useEffect(() => {
    if (!u) return;
    const timer = setTimeout(() => setU(undefined), 10_000);
    return () => clearTimeout(timer);
  }, [u]);
  if (!u) return null;
  return (
    <div className="toast" role="status">
      <span>{u.message}</span>
      <button onClick={() => { u.run(); setU(undefined); }}>{t('Undo')}</button>
    </div>
  );
}

const TABS: [string, string, string][] = [['', '🏠', 'Home'], ['plan', '🗓️', 'Plan'], ['pack', '🎒', 'Pack'], ['money', '💶', 'Money'], ['more', '☰', 'More']];

function TripRoutes({ id, page }: { id: string; page: string }) {
  const trip = useTrip(id);
  if (!trip) return <main className="screen"><p className="empty">{t('This trip no longer exists.')} <a href="#/">{t('All trips')}</a></p></main>;
  const pages: Record<string, (p: { trip: Trip }) => React.ReactNode> = {
    '': Overview, plan: Itinerary, map: MapScreen, pack: Packing, money: Budget, bookings: Bookings, documents: Documents, more: More,
  };
  const Page = pages[page] ?? Overview;
  const active = page in pages && ['map', 'bookings', 'documents'].includes(page) ? 'more' : page;
  return (
    <>
      <Page trip={trip} />
      <nav className="tabs">
        {TABS.map(([p, icon, label]) => (
          <a key={p} href={`#/trip/${id}${p ? '/' + p : ''}`} className={active === p ? 'on' : ''} aria-current={active === p ? 'page' : undefined}>
            <span aria-hidden>{icon}</span>{t(label)}
          </a>
        ))}
      </nav>
    </>
  );
}

export default function App() {
  // Oldest first, so travellers and lists keep the order in which they were added.
  const records = useLiveQuery(async () => (await db.records.toArray()).sort((x, y) => x.createdAt.localeCompare(y.createdAt)));
  const [a, b, c] = useRoute();
  const view = useCallback(() => {
    if (a === 'trip' && b) return <TripRoutes id={b} page={c ?? ''} />;
    if (a === 'kid' && b) return <Kid tripId={b} />;
    if (a === 'settings') return <Settings />;
    if (a === 'import') return <Import code={b} />;
    return <Trips />;
  }, [a, b, c]);
  if (!records) return null;
  return (
    <DataContext.Provider value={records}>
      {view()}
      <UndoToast />
    </DataContext.Provider>
  );
}
