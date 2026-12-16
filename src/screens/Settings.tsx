import { useState } from 'react';
import { applyPrefs } from '../App';
import { useRecords } from '../data';
import { LANGUAGES, t } from '../lib/i18n';
import { CURRENCIES, type AgeGroup, type Traveller } from '../lib/model';
import { make, remove, save, update } from '../lib/store';
import { FormSheet, Screen } from '../ui';
import ShareSheet from './ShareSheet';
import InstallHint from './InstallHint';

const AGES: [AgeGroup, string][] = [['adult', 'Adult'], ['school', 'School-age child'], ['toddler', 'Toddler or preschooler']];

export default function Settings() {
  const travellers = useRecords('traveller');
  const trips = useRecords('trip');
  const [edit, setEdit] = useState<{ x?: Traveller }>();
  const [exporting, setExporting] = useState(false);
  const [, rerender] = useState(0);
  const pref = (key: string, fallback: string, options: [string, string][], label: string) => (
    <label>{label}
      <select value={localStorage.getItem(key) ?? fallback} onChange={(e) => { localStorage.setItem(key, e.target.value); applyPrefs(); rerender((n) => n + 1); }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  return (
    <Screen title={t('Settings')} back="/">
      <h3>{t('Travellers')}</h3>
      <ul className="list">
        {travellers.map((x) => (
          <li key={x.id}><button className="plain" onClick={() => setEdit({ x })}><strong>{x.name}</strong><span>{AGES.find((a) => a[0] === x.ageGroup)?.[1]}</span></button></li>
        ))}
      </ul>
      <button onClick={() => setEdit({})}>＋ {t('Traveller')}</button>
      <h3>{t('Preferences')}</h3>
      <div className="card">
        {pref('pnr-lang', 'en', LANGUAGES, t('Language'))}
        {pref('pnr-currency', 'EUR', CURRENCIES.map((c) => [c, c]), t('Currency for new trips'))}
        {pref('pnr-theme', 'system', [['system', t('Same as phone')], ['light', t('Light')], ['dark', t('Dark')]], t('Theme'))}
      </div>
      <h3>{t('Your data')}</h3>
      <div className="grid">
        <button onClick={() => setExporting(true)}>📤 {t('Export all data')}</button>
        <a className="btn" href="#/import">📥 {t('Import')}</a>
      </div>
      <h3>{t('Install')}</h3>
      <InstallHint always />
      <p className="muted small">{t('Maps and place search © OpenStreetMap contributors. Drive times: OSRM. Weather: Open-Meteo.com (CC BY 4.0).')}</p>
      {exporting && <ShareSheet onClose={() => setExporting(false)} />}
      {edit && <FormSheet title={edit.x ? t('Edit traveller') : t('New traveller')} onClose={() => setEdit(undefined)}
        fields={[{ key: 'name', label: t('Name'), required: true }, { key: 'ageGroup', label: t('Age group'), type: 'select', options: AGES }]}
        initial={edit.x ?? { ageGroup: 'adult' }}
        onSave={async (v) => {
          if (edit.x) return update(edit.x, v as Partial<Traveller>);
          const x = make('traveller', v as Traveller);
          await save(x);
          // With only one trip, a new traveller joins it straight away.
          if (trips.length === 1) await update(trips[0], { travellerIds: [...trips[0].travellerIds, x.id] });
        }}
        onDelete={edit.x ? () => remove([edit.x!], t('Traveller deleted')) : undefined} />}
    </Screen>
  );
}
