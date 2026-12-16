import { memo, useEffect, useState } from 'react';
import { useRecords, useTripTravellers } from '../data';
import { t } from '../lib/i18n';
import { PACKING_CATEGORIES, type PackingItem, type Trip } from '../lib/model';
import { BUILTIN_TEMPLATES } from '../lib/templates';
import { addPacking, make, remove, save, toggleDone, update } from '../lib/store';
import { FormSheet, Screen, Sheet } from '../ui';

const Row = memo(function Row({ item, onEdit }: { item: PackingItem; onEdit: (p: PackingItem) => void }) {
  // Show the tick at once; the database write follows.
  const [done, setDone] = useState(item.done);
  useEffect(() => setDone(item.done), [item.done, item.doneAt]);
  return (
    <li className={'item' + (done ? ' done' : '')}>
      <label><input type="checkbox" checked={done} onChange={() => { setDone(!done); toggleDone({ ...item, done }); }} /><span>{item.name}{item.qty ? ` × ${item.qty}` : ''}</span></label>
      <button className="iconbtn no-print" onClick={() => onEdit(item)} aria-label={`${t('Edit')} ${item.name}`}>⋯</button>
    </li>
  );
}, (a, b) => a.item.updatedAt === b.item.updatedAt && a.item.doneAt === b.item.doneAt && a.onEdit === b.onEdit);

function TemplateSheet({ trip, selected, onClose }: { trip: Trip; selected: string; onClose: () => void }) {
  const travellers = useTripTravellers(trip);
  const saved = useRecords('template').filter((x) => x.type === 'packing');
  const all = [...BUILTIN_TEMPLATES.map((x) => ({ ...x, rec: undefined })), ...saved.map((x) => ({ id: x.id, name: x.name, items: x.items, rec: x }))];
  const [who, setWho] = useState<string[]>([selected]);
  const [tpl, setTpl] = useState(all[0].id);
  const [items, setItems] = useState<string>();
  const [msg, setMsg] = useState('');
  const current = all.find((x) => x.id === tpl) ?? all[0];
  const text = items ?? current.items.map((i) => `${i.category}: ${i.name}`).join('\n');
  const parsed = () => text.split('\n').flatMap((line) => {
    const m = line.match(/^\s*(?:([^:]+):)?\s*(.+?)\s*$/);
    return m ? [{ category: m[1]?.trim() || 'Other', name: m[2] }] : [];
  });
  return (
    <Sheet title={t('Apply a template')} onClose={onClose}>
      <label>{t('Template')}
        <select value={tpl} onChange={(e) => { setTpl(e.target.value); setItems(undefined); setMsg(''); }}>
          {all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      <label>{t('Items (one per line, edit freely)')}
        <textarea rows={8} value={text} onChange={(e) => setItems(e.target.value)} />
      </label>
      <fieldset><legend>{t('For')}</legend><div className="chips">
        {travellers.map((x) => <button key={x.id} className={'chip' + (who.includes(x.id) ? ' on' : '')} aria-pressed={who.includes(x.id)}
          onClick={() => setWho(who.includes(x.id) ? who.filter((i) => i !== x.id) : [...who, x.id])}>{x.name}</button>)}
      </div></fieldset>
      <div className="row end">
        {current.rec && <button className="danger" onClick={async () => { await remove([current.rec!], t('Template deleted')); setTpl(all[0].id); setItems(undefined); }}>{t('Delete')}</button>}
        <button onClick={async () => {
          const name = prompt(t('Name for the template'), current.name)?.trim();
          if (!name) return;
          if (current.rec && name === current.name) await update(current.rec, { items: parsed() });
          else { const r = make('template', { type: 'packing', name, items: parsed() }); await save(r); setTpl(r.id); }
          setItems(undefined); setMsg(t('Template saved.'));
        }}>{t('Save template')}</button>
        <button className="primary" disabled={!who.length} onClick={async () => setMsg(t('{n} items added.', { n: await addPacking(trip.id, who, parsed()) }))}>{t('Apply')}</button>
      </div>
      {msg && <p role="status">{msg}</p>}
    </Sheet>
  );
}

export default function Packing({ trip }: { trip: Trip }) {
  const travellers = useTripTravellers(trip);
  const items = useRecords('packing', trip.id);
  const [chosen, setChosen] = useState(() => sessionStorage.getItem('pnr-packer') ?? '');
  const who = travellers.find((x) => x.id === chosen) ?? travellers[0];
  const [templates, setTemplates] = useState(false);
  const [editing, setEditing] = useState<PackingItem>();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Clothes');
  const [onEdit] = useState(() => (p: PackingItem) => setEditing(p));
  const mine = items.filter((x) => x.travellerId === who?.id);
  const cats = [...new Set([...PACKING_CATEGORIES, ...mine.map((x) => x.category)])].filter((c) => mine.some((x) => x.category === c));

  if (!who) return (
    <Screen title={t('Pack')} back={`/trip/${trip.id}`}>
      <p className="empty">{t('Add travellers to this trip first.')} <a href="#/settings">{t('Add travellers')}</a></p>
    </Screen>
  );
  return (
    <Screen title={t('Pack')} back={`/trip/${trip.id}`} actions={<>
      <button onClick={() => setTemplates(true)}>{t('Template')}</button>
      <button className="iconbtn" onClick={() => print()} aria-label={t('Print')}>🖨️</button></>}>
      <div className="chips sticky no-print">
        {travellers.map((x) => {
          const list = items.filter((p) => p.travellerId === x.id);
          return <button key={x.id} className={'chip' + (x.id === who.id ? ' on' : '')} aria-pressed={x.id === who.id}
            onClick={() => { setChosen(x.id); sessionStorage.setItem('pnr-packer', x.id); }}>{x.name} {list.length ? `${list.filter((p) => p.done).length}/${list.length}` : ''}</button>;
        })}
      </div>
      <form className="row addrow no-print" onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim()) { await addPacking(trip.id, [who.id], [{ name, category }]); setName(''); }
      }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Add item…')} aria-label={t('Add item…')} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('Category')}>{PACKING_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="primary">{t('Add')}</button>
      </form>
      <h2 className="print-only">{trip.name} · {who.name}</h2>
      {!mine.length && <p className="empty">{t('This list is empty. Apply a template or add items.')}</p>}
      {cats.map((c) => {
        const list = mine.filter((x) => x.category === c).sort((a, b) => a.name.localeCompare(b.name));
        return (
          <section key={c}>
            <h3 className="row between"><span>{c}</span><span className="muted">{list.filter((x) => x.done).length}/{list.length}</span></h3>
            <ul className="list packing">{list.map((x) => <Row key={x.id} item={x} onEdit={onEdit} />)}</ul>
          </section>
        );
      })}
      {templates && <TemplateSheet trip={trip} selected={who.id} onClose={() => setTemplates(false)} />}
      {editing && <FormSheet title={t('Edit item')} initial={{ ...editing, qty: editing.qty ? String(editing.qty) : '' }} onClose={() => setEditing(undefined)}
        fields={[{ key: 'name', label: t('Item'), required: true }, { key: 'category', label: t('Category'), list: PACKING_CATEGORIES }, { key: 'qty', label: t('Quantity'), type: 'decimal' }]}
        onSave={(v) => update(editing, { name: v.name, category: v.category ?? 'Other', qty: Number(v.qty) > 0 ? Number(v.qty) : undefined })}
        onDelete={() => remove([editing], t('Item deleted'))} />}
    </Screen>
  );
}
