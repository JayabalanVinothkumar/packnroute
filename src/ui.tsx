import { useEffect, useState, type ReactNode } from 'react';
import { t } from './lib/i18n';
import { searchPlace, type Place } from './lib/geo';

export const NotSet = () => <span className="notset">{t('Not set')}</span>;
export const orNotSet = (v: ReactNode) => (v === undefined || v === null || v === '' ? <NotSet /> : v);

export const go = (path: string) => { location.hash = path; };

export function Screen({ title, back, actions, children }: { title: string; back?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="screen">
      <header className="bar">
        {back !== undefined && <a className="iconbtn" href={'#' + back} aria-label={t('Back')}>‹</a>}
        <h1>{title}</h1>
        <div className="actions">{actions}</div>
      </header>
      {children}
    </main>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label={t('Close')}>✕</button></header>
        {children}
      </div>
    </div>
  );
}

export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'time' | 'textarea' | 'select' | 'url' | 'tel' | 'decimal' | 'checkbox' | 'multi' | 'place';
  options?: [string, string][];
  required?: boolean;
  list?: string[];
}
export type Values = Record<string, any>;

/** One form for every record type. Empty fields stay unset. */
export function FormSheet({ title, fields, initial, onSave, onClose, onDelete, extra }: {
  title: string; fields: Field[]; initial: Values; onClose: () => void;
  onSave: (v: Values) => unknown; onDelete?: () => unknown; extra?: ReactNode;
}) {
  const [v, setV] = useState<Values>(initial);
  const [busy, setBusy] = useState(false);
  const set = (patch: Values) => setV((old) => ({ ...old, ...patch }));
  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        const clean = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() || undefined : x]));
        if (fields.some((f) => f.required && !clean[f.key])) return setBusy(false);
        await onSave(clean);
        onClose();
      }}>
        {fields.map((f) => {
          if (f.type === 'place') return <PlaceField key={f.key} label={f.label} v={v} set={set} />;
          if (f.type === 'checkbox') return (
            <label key={f.key} className="check"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => set({ [f.key]: e.target.checked })} />{f.label}</label>
          );
          if (f.type === 'multi') return (
            <fieldset key={f.key}><legend>{f.label}</legend><div className="chips">
              {f.options!.map(([val, lab]) => {
                const on = (v[f.key] ?? []).includes(val);
                return <button type="button" key={val} className={'chip' + (on ? ' on' : '')} aria-pressed={on}
                  onClick={() => set({ [f.key]: on ? v[f.key].filter((x: string) => x !== val) : [...(v[f.key] ?? []), val] })}>{lab}</button>;
              })}
              {!f.options!.length && <span className="muted">{t('Add travellers in Settings first.')}</span>}
            </div></fieldset>
          );
          const common = { value: v[f.key] ?? '', required: f.required, onChange: (e: { target: { value: string } }) => set({ [f.key]: e.target.value }) };
          return (
            <label key={f.key}>{f.label}
              {f.type === 'textarea' ? <textarea rows={3} {...common} />
                : f.type === 'select' ? <select {...common}>{f.options!.map(([val, lab]) => <option key={val} value={val}>{lab}</option>)}</select>
                  : <input type={f.type === 'decimal' ? 'text' : f.type ?? 'text'} inputMode={f.type === 'decimal' ? 'decimal' : undefined}
                    list={f.list ? 'list-' + f.key : undefined} {...common} />}
              {f.list && <datalist id={'list-' + f.key}>{f.list.map((x) => <option key={x} value={x} />)}</datalist>}
            </label>
          );
        })}
        {extra}
        <div className="row end">
          {onDelete && <button type="button" className="danger" onClick={async () => { await onDelete(); onClose(); }}>{t('Delete')}</button>}
          <button type="submit" className="primary" disabled={busy}>{t('Save')}</button>
        </div>
      </form>
    </Sheet>
  );
}

/** Place name with a search button; a picked result fills in address and location. */
function PlaceField({ label, v, set }: { label: string; v: Values; set: (p: Values) => void }) {
  const [results, setResults] = useState<Place[]>();
  const [msg, setMsg] = useState('');
  const run = async () => {
    if (!v.place?.trim()) return;
    setMsg(t('Searching…')); setResults(undefined);
    try {
      const r = await searchPlace(v.place);
      setResults(r); setMsg(r.length ? '' : t('No place found.'));
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="placefield">
      <label>{label}
        <span className="row">
          <input value={v.place ?? ''} onChange={(e) => set({ place: e.target.value, lat: undefined, lon: undefined, address: undefined })}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } }} />
          <button type="button" onClick={run}>{t('Search')}</button>
        </span>
      </label>
      {msg && <p className="muted">{msg}</p>}
      {results?.map((r) => (
        <button type="button" key={r.address} className="result" onClick={() => { set({ place: r.name, address: r.address, lat: r.lat, lon: r.lon }); setResults(undefined); }}>{r.address}</button>
      ))}
      {results?.length ? <p className="muted small">{t('Search by OpenStreetMap contributors')}</p> : null}
      {v.lat !== undefined && !results && <p className="muted small">📍 {v.address ?? t('Location set')}</p>}
    </div>
  );
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
