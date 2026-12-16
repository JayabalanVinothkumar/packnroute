import { useState } from 'react';
import { useRecords } from '../data';
import { t } from '../lib/i18n';
import type { Booking, Trip } from '../lib/model';
import { make, remove, save, update } from '../lib/store';
import { fmtDay } from '../lib/util';
import { FormSheet, orNotSet, Screen, type Field } from '../ui';
import { AttachmentList, AttachmentPicker } from './Attachments';

const TYPES: [string, string][] = [['hotel', 'Hotel'], ['train', 'Train'], ['ticket', 'Ticket'], ['other', 'Other']];

function BookingForm({ trip, booking, onClose }: { trip: Trip; booking?: Booking; onClose: () => void }) {
  const [files, setFiles] = useState(booking?.attachmentIds ?? []);
  const fields: Field[] = [
    { key: 'type', label: t('Type'), type: 'select', options: TYPES },
    { key: 'title', label: t('Name'), required: true },
    { key: 'confirmationNo', label: t('Confirmation number') },
    { key: 'checkInDate', label: t('Check-in / departure date'), type: 'date' },
    { key: 'checkInTime', label: t('Check-in / departure time'), type: 'time' },
    { key: 'checkOutDate', label: t('Check-out / arrival date'), type: 'date' },
    { key: 'checkOutTime', label: t('Check-out / arrival time'), type: 'time' },
    { key: 'address', label: t('Address'), type: 'textarea' },
    { key: 'phone', label: t('Phone'), type: 'tel' },
  ];
  return (
    <FormSheet title={booking ? t('Edit booking') : t('New booking')} fields={fields} onClose={onClose}
      initial={booking ?? { type: 'hotel', checkInDate: trip.startDate, checkOutDate: trip.endDate }}
      extra={<AttachmentPicker ids={files} onChange={setFiles} />}
      onDelete={booking ? () => remove([booking], t('Booking deleted')) : undefined}
      onSave={(v) => booking ? update(booking, { ...v, attachmentIds: files } as Partial<Booking>)
        : save(make('booking', { ...(v as Booking), tripId: trip.id, attachmentIds: files }))} />
  );
}

export default function Bookings({ trip }: { trip: Trip }) {
  const list = useRecords('booking', trip.id).sort((a, b) => (a.checkInDate ?? '9999').localeCompare(b.checkInDate ?? '9999'));
  const [edit, setEdit] = useState<{ b?: Booking }>();
  const when = (d?: string, time?: string) => orNotSet(d ? `${fmtDay(d)}${time ? ' ' + time : ''}` : time);
  return (
    <Screen title={t('Bookings')} back={`/trip/${trip.id}`}>
      {!list.length && <p className="empty">{t('No bookings yet.')}</p>}
      {list.map((b) => (
        <article className="card" key={b.id}>
          <header className="row between"><h2>{b.title}</h2><button className="iconbtn" onClick={() => setEdit({ b })} aria-label={t('Edit booking')}>✏️</button></header>
          <p className="muted">{TYPES.find((x) => x[0] === b.type)?.[1]}</p>
          <p>{t('Confirmation')}: {orNotSet(b.confirmationNo)} {b.confirmationNo && <button className="link" onClick={() => navigator.clipboard?.writeText(b.confirmationNo!)}>{t('Copy')}</button>}</p>
          <p>{b.type === 'hotel' ? t('Check-in') : t('Departure')}: {when(b.checkInDate, b.checkInTime)}</p>
          <p>{b.type === 'hotel' ? t('Check-out') : t('Arrival')}: {when(b.checkOutDate, b.checkOutTime)}</p>
          <p>{t('Address')}: {orNotSet(b.address)}</p>
          <p>{t('Phone')}: {orNotSet(b.phone)}</p>
          <div className="row">
            {b.phone && <a className="btn" href={`tel:${b.phone.replace(/[^+\d]/g, '')}`}>📞 {t('Call')}</a>}
            {b.address && <a className="btn" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(b.address)}`}>📍 {t('Open map')}</a>}
            <AttachmentList ids={b.attachmentIds} />
          </div>
        </article>
      ))}
      <button className="fab" onClick={() => setEdit({})}>＋ {t('Booking')}</button>
      {edit && <BookingForm trip={trip} booking={edit.b} onClose={() => setEdit(undefined)} />}
    </Screen>
  );
}
