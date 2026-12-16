import { useState } from 'react';
import { t } from '../lib/i18n';
import type { Trip } from '../lib/model';
import { collect, encode } from '../lib/share';
import { markSynced } from '../lib/store';
import { download, Sheet } from '../ui';

/** Share one trip, or (without a trip) export everything. */
export default function ShareSheet({ trip, onClose }: { trip?: Trip; onClose: () => void }) {
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [link, setLink] = useState('');

  const run = async (mode: 'link' | 'file') => {
    setMsg(t('Preparing…')); setLink('');
    try {
      const payload = await collect(trip?.id, mode === 'file');
      const code = await encode(payload, pass || undefined);
      if (mode === 'link') {
        const url = `${location.origin}${location.pathname}#/import/${code}`;
        if (url.length > 60_000) return setMsg(t('This trip is too large for a link. Send the file instead.'));
        await markSynced(payload.records);
        setLink(url); setMsg('');
        if (navigator.share) await navigator.share({ title: trip!.name, url });
        else await navigator.clipboard.writeText(url).then(() => setMsg(t('Link copied.')));
      } else {
        const name = `${(trip?.name ?? 'packnroute-backup').replace(/[^\p{L}\p{N} _-]/gu, '')}.packnroute.txt`;
        const file = new File([code], name, { type: 'text/plain' });
        await markSynced(payload.records);
        if (trip && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: trip.name });
        else download(name, code, 'text/plain');
        setMsg(t('File ready.'));
      }
    } catch (e) {
      setMsg((e as Error).name === 'AbortError' ? '' : (e as Error).message);
    }
  };

  return (
    <Sheet title={trip ? t('Share trip') : t('Export all data')} onClose={onClose}>
      <label>{t('Passphrase (optional, recommended)')}
        <input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
      </label>
      {trip && <p className="muted small">{t('A link carries the itinerary, packing, budget and booking details. A file also carries attachments and travel documents.')}</p>}
      <div className="row end">
        {trip && <button onClick={() => run('link')}>🔗 {t('Share link')}</button>}
        <button className="primary" onClick={() => run('file')}>📄 {trip ? t('Share file') : t('Save file')}</button>
      </div>
      {msg && <p role="status">{msg}</p>}
      {link && <textarea className="code" readOnly rows={3} value={link} onFocus={(e) => e.target.select()} aria-label={t('Share link')} />}
    </Sheet>
  );
}
