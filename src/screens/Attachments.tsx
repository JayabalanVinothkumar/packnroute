import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { t } from '../lib/i18n';
import { addAttachment, offerUndo } from '../lib/store';

export function open(id: string) {
  db.attachments.get(id).then((a) => {
    if (!a) return alert(t('This file is not on this phone. Ask for a shared file, not a link.'));
    const url = URL.createObjectURL(a.blob);
    // Images and PDFs open; anything else is downloaded, so imported files cannot run as pages.
    const view = /^(image\/(png|jpe?g|webp|gif|heic)|application\/pdf)$/.test(a.mimeType);
    const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
    if (!view) link.download = a.fileName;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  });
}

export function AttachmentList({ ids }: { ids: string[] }) {
  const files = useLiveQuery(() => db.attachments.bulkGet(ids), [ids.join()]);
  return <>{ids.map((id, i) => <button key={id} onClick={() => open(id)}>📎 {files?.[i]?.fileName ?? t('Attachment')}</button>)}</>;
}

/** Attachment editor used inside forms. */
export function AttachmentPicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const [error, setError] = useState('');
  return (
    <fieldset><legend>{t('Photo or PDF')}</legend>
      {ids.map((id) => (
        <div key={id} className="row">
          <AttachmentList ids={[id]} />
          <button type="button" className="danger" onClick={() => {
            const before = ids;
            onChange(ids.filter((x) => x !== id));
            offerUndo(t('Attachment removed'), async () => onChange(before));
          }}>{t('Remove')}</button>
        </div>
      ))}
      <input type="file" accept="image/*,application/pdf" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try { onChange([...ids, await addAttachment(f)]); setError(''); } catch (err) { setError((err as Error).message); }
      }} />
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
