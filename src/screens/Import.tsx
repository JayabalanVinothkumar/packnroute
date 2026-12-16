import { useState } from 'react';
import { t } from '../lib/i18n';
import type { Rec } from '../lib/model';
import { apply, decode, needsPassphrase } from '../lib/share';
import type { MergeResult } from '../lib/merge';
import { Screen } from '../ui';

const label = (r: Rec) => ('title' in r && r.title) || ('name' in r && r.name) || ('category' in r && r.category) || r.kind;

export default function Import({ code }: { code?: string }) {
  const [text, setText] = useState(code ?? '');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [result, setResult] = useState<MergeResult>();

  const run = async () => {
    setMsg('');
    try {
      setResult(await apply(await decode(text, pass || undefined)));
      history.replaceState(null, '', '#/import'); // drop the data from the address bar
    } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <Screen title={t('Import')} back="/">
      {result ? (
        <div className="card">
          <h2>{t('Imported')}</h2>
          <p>{t('{a} added, {u} updated.', { a: result.added, u: result.updated })}</p>
          {!!result.conflicts.length && (
            <div className="notice">
              <p><strong>{t('Merged')}:</strong> {t('changed on both phones, the newer version was kept.')}</p>
              <ul>{result.conflicts.map((r) => <li key={r.id}>{String(label(r))}</li>)}</ul>
            </div>
          )}
          <a className="btn primary" href="#/">{t('Show trips')}</a>
        </div>
      ) : (
        <div className="card">
          <label>{t('Choose a shared file')}
            <input type="file" accept=".txt,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
          </label>
          <label>{t('…or paste a share link')}
            <textarea rows={3} className="code" value={text.length > 3000 ? text.slice(0, 80) + '…' : text} onChange={(e) => setText(e.target.value)} />
          </label>
          {text && needsPassphrase(text) && <label>{t('Passphrase')}<input type="password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>}
          <button className="primary" disabled={!text.trim()} onClick={run}>{t('Import')}</button>
          {msg && <p className="error" role="alert">{msg}</p>}
          <p className="muted small">{t('Items are matched by ID. Nothing on this phone is removed unless it was deleted on the other phone later.')}</p>
        </div>
      )}
    </Screen>
  );
}
