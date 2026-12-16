import { useState } from 'react';
import { useRecords, useTripTravellers } from '../data';
import { t } from '../lib/i18n';
import { BUDGET_CATEGORIES, CURRENCIES, type Expense, type Trip } from '../lib/model';
import { settle, toHome } from '../lib/settle';
import { make, remove, save, update } from '../lib/store';
import { fmtDay, fmtMoney, nowIn, parseMoney } from '../lib/util';
import { FormSheet, NotSet, Screen } from '../ui';

export default function Budget({ trip }: { trip: Trip }) {
  const travellers = useTripTravellers(trip);
  const lines = useRecords('budget', trip.id);
  const expenses = useRecords('expense', trip.id);
  const [plan, setPlan] = useState<string>();
  const [exp, setExp] = useState<{ e?: Expense }>();
  const [rates, setRates] = useState(false);
  const home = trip.homeCurrency;
  const money = (amountMinor: number, currency = home) => fmtMoney({ amountMinor, currency });
  const name = (id: string) => travellers.find((x) => x.id === id)?.name ?? t('Removed traveller');
  const missing = [...new Set([...expenses.map((e) => e.amount), ...lines.flatMap((l) => (l.planned ? [l.planned] : []))]
    .filter((m) => toHome(m, home, trip.rates) === undefined).map((m) => m.currency))];
  const sum = (list: (number | undefined)[]) => { const v = list.filter((x): x is number => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) : undefined; };
  const cats = [...new Set([...BUDGET_CATEGORIES, ...expenses.map((e) => e.category), ...lines.map((l) => l.category)])];
  const rows = cats.map((c) => {
    const line = lines.find((l) => l.category === c);
    return {
      c, line,
      planned: line?.planned ? toHome(line.planned, home, trip.rates) : undefined,
      spent: sum(expenses.filter((e) => e.category === c).map((e) => toHome(e.amount, home, trip.rates))),
    };
  });
  const totalPlanned = sum(rows.map((r) => r.planned)), totalSpent = sum(rows.map((r) => r.spent));
  const owed = settle(expenses, home, trip.rates);
  const show = (v?: number) => (v === undefined ? <NotSet /> : money(v));
  const left = (p?: number, s?: number) => (p === undefined ? null : <span className={p - (s ?? 0) < 0 ? 'error' : ''}>{money(Math.abs(p - (s ?? 0)))} {p - (s ?? 0) < 0 ? t('over') : t('left')}</span>);
  const adults = travellers.filter((x) => x.ageGroup === 'adult');

  return (
    <Screen title={t('Money')} back={`/trip/${trip.id}`} actions={<button onClick={() => setRates(true)}>{home} ⇄</button>}>
      {!!missing.length && <p className="notice">{t('No exchange rate for {c}: those amounts are left out of the totals.', { c: missing.join(', ') })} <button onClick={() => setRates(true)}>{t('Set rate')}</button></p>}
      <section className="card hero">
        <p>{t('Planned')}: <strong>{show(totalPlanned)}</strong></p>
        <p>{t('Spent')}: <strong>{show(totalSpent)}</strong></p>
        <p>{left(totalPlanned, totalSpent)}</p>
      </section>
      <h3>{t('By category')} <span className="muted small">{t('(tap to plan)')}</span></h3>
      <ul className="list">
        {rows.map((r) => (
          <li key={r.c}><button className="plain" onClick={() => setPlan(r.c)}>
            <strong>{r.c}</strong>
            <span>{t('Plan')} {show(r.planned)} · {t('Spent')} {show(r.spent)} {r.planned !== undefined && <> · {left(r.planned, r.spent)}</>}</span>
          </button></li>
        ))}
      </ul>
      <h3>{t('Who owes whom')}</h3>
      {owed.length ? <ul className="list">{owed.map((o) => <li key={o.from + o.to}>{name(o.from)} → {name(o.to)}: <strong>{money(o.amountMinor)}</strong></li>)}</ul>
        : <p className="muted">{expenses.length ? t('Nobody owes anything.') : t('Add an expense to see this.')}</p>}
      <h3>{t('Expenses')}</h3>
      <ul className="list">
        {[...expenses].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).map((e) => (
          <li key={e.id}><button className="plain" onClick={() => setExp({ e })}>
            <strong>{fmtMoney(e.amount)} · {e.category}</strong>
            <span>{e.note ? `${e.note} · ` : ''}{t('paid by')} {name(e.paidBy)}{e.date ? ` · ${fmtDay(e.date)}` : ''}</span>
          </button></li>
        ))}
      </ul>
      <button className="fab" onClick={() => travellers.length ? setExp({}) : alert(t('Add travellers to this trip first.'))}>＋ {t('Expense')}</button>

      {plan && <FormSheet title={t('Planned for {c}', { c: plan })} onClose={() => setPlan(undefined)}
        fields={[{ key: 'amount', label: t('Amount (empty = not set)'), type: 'decimal' }, { key: 'currency', label: t('Currency'), type: 'select', options: CURRENCIES.map((c) => [c, c]) }]}
        initial={(() => { const l = lines.find((x) => x.category === plan); return { amount: l?.planned ? String(l.planned.amountMinor / 100) : '', currency: l?.planned?.currency ?? home }; })()}
        onSave={(v) => {
          const planned = parseMoney(v.amount ?? '', v.currency);
          const l = lines.find((x) => x.category === plan);
          return l ? update(l, { planned }) : save(make('budget', { id: `bl:${trip.id}:${plan}`, tripId: trip.id, category: plan, planned }));
        }} />}

      {exp && <FormSheet title={exp.e ? t('Edit expense') : t('New expense')} onClose={() => setExp(undefined)}
        fields={[
          { key: 'amount', label: t('Amount'), type: 'decimal', required: true },
          { key: 'currency', label: t('Currency'), type: 'select', options: CURRENCIES.map((c) => [c, c]) },
          { key: 'category', label: t('Category'), type: 'select', options: cats.map((c) => [c, c]) },
          { key: 'paidBy', label: t('Paid by'), type: 'select', options: travellers.map((x) => [x.id, x.name]) },
          { key: 'sharedBy', label: t('Shared by'), type: 'multi', options: travellers.map((x) => [x.id, x.name]) },
          { key: 'date', label: t('Date'), type: 'date' },
          { key: 'note', label: t('Note') },
        ]}
        initial={exp.e ? { ...exp.e, amount: String(exp.e.amount.amountMinor / 100), currency: exp.e.amount.currency }
          : { currency: home, category: 'Food', paidBy: (adults[0] ?? travellers[0])?.id, sharedBy: (adults.length ? adults : travellers).map((x) => x.id), date: nowIn(trip.timeZone).date }}
        onSave={(v) => {
          const amount = parseMoney(v.amount, v.currency);
          if (!amount) return alert(t('That amount is not a number.'));
          const data = { amount, category: v.category, paidBy: v.paidBy, sharedBy: v.sharedBy?.length ? v.sharedBy : [v.paidBy], date: v.date, note: v.note };
          return exp.e ? update(exp.e, data) : save(make('expense', { ...data, tripId: trip.id }));
        }}
        onDelete={exp.e ? () => remove([exp.e!], t('Expense deleted')) : undefined} />}

      {rates && <FormSheet title={t('Currency and exchange rates')} onClose={() => setRates(false)}
        fields={[
          { key: 'home', label: t('Trip currency'), type: 'select', options: CURRENCIES.map((c) => [c, c]) },
          ...CURRENCIES.filter((c) => c !== home).map((c) => ({ key: c, label: `1 ${c} = ? ${home}`, type: 'decimal' as const })),
        ]}
        initial={{ home, ...Object.fromEntries(Object.entries(trip.rates).map(([k, v]) => [k, String(v)])) }}
        onSave={(v) => {
          // Rates are relative to the trip currency, so they are cleared when it changes.
          const next = v.home !== home ? {} : Object.fromEntries(CURRENCIES.flatMap((c) => {
            const n = Number(String(v[c] ?? '').replace(',', '.'));
            return c !== home && n > 0 ? [[c, n]] : [];
          }));
          return update(trip, { homeCurrency: v.home, rates: next });
        }} />}
    </Screen>
  );
}
