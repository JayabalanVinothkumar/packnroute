import type { Expense, Money } from './model';

/** Converts to the home currency. rates[X] = home units for 1 X. Undefined when no rate is set. */
export function toHome(m: Money, home: string, rates: Record<string, number>): number | undefined {
  if (m.currency === home) return m.amountMinor;
  const r = rates[m.currency];
  return r > 0 ? Math.round(m.amountMinor * r) : undefined;
}

export interface Transfer { from: string; to: string; amountMinor: number }

export function settle(expenses: Expense[], home: string, rates: Record<string, number>): Transfer[] {
  const bal = new Map<string, number>();
  const add = (id: string, v: number) => bal.set(id, (bal.get(id) ?? 0) + v);
  for (const e of expenses) {
    const total = toHome(e.amount, home, rates);
    if (total === undefined || !e.paidBy || !e.sharedBy.length) continue;
    add(e.paidBy, total);
    const share = Math.floor(total / e.sharedBy.length);
    let rest = total - share * e.sharedBy.length;
    for (const id of [...e.sharedBy].sort()) add(id, -(share + (rest-- > 0 ? 1 : 0)));
  }
  const debtors = [...bal].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const creditors = [...bal].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const out: Transfer[] = [];
  for (let i = 0, j = 0; i < debtors.length && j < creditors.length; ) {
    const amt = Math.min(debtors[i].v, creditors[j].v);
    out.push({ from: debtors[i].id, to: creditors[j].id, amountMinor: amt });
    debtors[i].v -= amt; creditors[j].v -= amt;
    if (!debtors[i].v) i++;
    if (!creditors[j].v) j++;
  }
  return out;
}
