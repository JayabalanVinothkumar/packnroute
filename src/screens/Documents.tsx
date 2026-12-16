import { useState } from 'react';
import { useRecords } from '../data';
import { t } from '../lib/i18n';
import type { Doc, Trip } from '../lib/model';
import { documentWarning } from '../lib/reminders';
import { make, remove, save, update } from '../lib/store';
import { fmtDay, nowIn } from '../lib/util';
import { FormSheet, orNotSet, Screen, type Field } from '../ui';
import { AttachmentList, AttachmentPicker } from './Attachments';

const TYPES: [string, string][] = [['passport', 'Passport'], ['insurance', 'Insurance'], ['ticket', 'Ticket'], ['other', 'Other']];

function DocForm({ doc, onClose }: { doc?: Doc; onClose: () => void }) {
  const travellers = useRecords('traveller');
  const [files, setFiles] = useState(doc?.attachmentIds ?? []);
  const fields: Field[] = [
    { key: 'type', label: t('Type'), type: 'select', options: TYPES },
    { key: 'title', label: t('Name'), required: true },
    { key: 'travellerId', label: t('Belongs to'), type: 'select', options: [['', t('Everyone')], ...travellers.map((x) => [x.id, x.name] as [string, string])] },
    { key: 'number', label: t('Number') },
    { key: 'expiresOn', label: t('Expiry date'), type: 'date' },
  ];
  return (
    <FormSheet title={doc ? t('Edit document') : t('New document')} fields={fields} onClose={onClose}
      initial={doc ?? { type: 'passport' }} extra={<AttachmentPicker ids={files} onChange={setFiles} />}
      onDelete={doc ? () => remove([doc], t('Document deleted')) : undefined}
      onSave={(v) => doc ? update(doc, { ...v, attachmentIds: files } as Partial<Doc>)
        : save(make('document', { ...(v as Doc), attachmentIds: files }))} />
  );
}

export default function Documents({ trip }: { trip: Trip }) {
  const docs = useRecords('document').sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'));
  const trips = useRecords('trip');
  const travellers = useRecords('traveller');
  const [edit, setEdit] = useState<{ d?: Doc }>();
  return (
    <Screen title={t('Documents')} back={`/trip/${trip.id}/more`}>
      <p className="muted small">{t('Stored only on this phone, without encryption. Keep your screen lock on.')}</p>
      {!docs.length && <p className="empty">{t('No documents yet.')}</p>}
      {docs.map((d) => {
        const warning = d.expiresOn && d.expiresOn < nowIn(trip.timeZone).date ? t('Expired') : documentWarning(d, trips);
        return (
          <article className={'card' + (warning ? ' alert' : '')} key={d.id}>
            <header className="row between"><h2>{d.title}</h2><button className="iconbtn" onClick={() => setEdit({ d })} aria-label={t('Edit document')}>✏️</button></header>
            {warning && <p className="error">⚠️ {warning}</p>}
            <p className="muted">{TYPES.find((x) => x[0] === d.type)?.[1]} · {travellers.find((x) => x.id === d.travellerId)?.name ?? t('Everyone')}</p>
            <p>{t('Number')}: {orNotSet(d.number)}</p>
            <p>{t('Expires')}: {orNotSet(d.expiresOn && `${fmtDay(d.expiresOn)} ${d.expiresOn.slice(0, 4)}`)}</p>
            <div className="row"><AttachmentList ids={d.attachmentIds} /></div>
          </article>
        );
      })}
      <button className="fab" onClick={() => setEdit({})}>＋ {t('Document')}</button>
      {edit && <DocForm doc={edit.d} onClose={() => setEdit(undefined)} />}
    </Screen>
  );
}
