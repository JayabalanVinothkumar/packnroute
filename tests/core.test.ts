import { describe, expect, it } from 'vitest';
import { mergeRecords } from '../src/lib/merge';
import { settle, toHome } from '../src/lib/settle';
import { decode, encode } from '../src/lib/share';
import { parseForecast, suggestions } from '../src/lib/weather';
import { placeMove } from '../src/lib/order';
import { ics, reminders } from '../src/lib/reminders';
import { dayRange, nowIn, parseMoney, safeUrl } from '../src/lib/util';

const rec = (id: string, updatedAt: string, extra: object = {}): any => ({ id, kind: 'stop', title: id, rank: 1, createdAt: updatedAt, updatedAt, updatedBy: 'x', ...extra });
const pack = (updatedAt: string, extra: object = {}): any => rec('p', updatedAt, { kind: 'packing', name: 'Hat', done: false, ...extra });

describe('merge', () => {
  it('adds new items and keeps local ones', () => {
    const r = mergeRecords([rec('a', '1')], [rec('b', '1')], {});
    expect(r.put.map((x) => x.id)).toEqual(['b']);
    expect(r.added).toBe(1);
  });
  it('takes a one-sided change without a merged note', () => {
    const r = mergeRecords([rec('a', '1')], [rec('a', '2', { title: 'new' })], { a: '1' });
    expect(r.put[0]).toMatchObject({ title: 'new' });
    expect(r.conflicts).toEqual([]);
  });
  it('keeps the newer of two changes and reports it', () => {
    const r = mergeRecords([rec('a', '3', { title: 'mine' })], [rec('a', '2', { title: 'theirs' })], { a: '1' });
    expect(r.put).toEqual([]);
    expect(r.conflicts).toHaveLength(1);
  });
  it('carries deletes', () => {
    const r = mergeRecords([rec('a', '1')], [rec('a', '2', { deletedAt: '2' })], { a: '1' });
    expect(r.put[0].deletedAt).toBe('2');
  });
  it('never loses a tick to a rename', () => {
    const mine = pack('1', { done: true, doneAt: '3' });
    const theirs = pack('2', { name: 'Warm hat' });
    const r = mergeRecords([mine], [theirs], { p: '1' });
    expect(r.put[0]).toMatchObject({ name: 'Warm hat', done: true });
    expect(r.conflicts).toEqual([]);
  });
  it('is a no-op on the same data', () => expect(mergeRecords([rec('a', '1')], [rec('a', '1')], {}).put).toEqual([]));
});

describe('money', () => {
  const e = (amountMinor: number, paidBy: string, sharedBy: string[], currency = 'EUR'): any => ({ amount: { amountMinor, currency }, paidBy, sharedBy });
  it('never invents a rate', () => expect(toHome({ amountMinor: 100, currency: 'CHF' }, 'EUR', {})).toBeUndefined());
  it('settles with rounding', () => {
    const t = settle([e(1000, 'a', ['a', 'b', 'c'])], 'EUR', {});
    expect(t.reduce((s, x) => s + x.amountMinor, 0)).toBe(666);
  });
  it('converts currencies', () => expect(settle([e(1000, 'a', ['b'], 'CHF')], 'EUR', { CHF: 1.1 })).toEqual([{ from: 'b', to: 'a', amountMinor: 1100 }]));
  it('parses input, leaving empty unset', () => {
    expect(parseMoney('', 'EUR')).toBeUndefined();
    expect(parseMoney('12,50', 'EUR')?.amountMinor).toBe(1250);
    expect(parseMoney('1,234.50', 'EUR')?.amountMinor).toBe(123450);
  });
});

describe('share', () => {
  const payload: any = { app: 'packnroute', version: 1, records: [rec('a', '1', { title: 'Brocken ❄ ü தமிழ்' })] };
  it('round trips a link', async () => expect(await decode('https://x.io/packnroute/#/import/' + (await encode(payload)))).toEqual(payload));
  it('protects with a passphrase', async () => {
    const code = await encode(payload, 'secret');
    expect(code.startsWith('e1.')).toBe(true);
    await expect(decode(code, 'wrong')).rejects.toThrow('Wrong passphrase');
    expect(await decode(code, 'secret')).toEqual(payload);
  });
  it('rejects other text', async () => await expect(decode('hello')).rejects.toThrow());
});

describe('weather, dates, order, reminders', () => {
  it('leaves missing days without a forecast', () => {
    const f = parseForecast({ daily: { time: ['2026-12-23', '2026-12-24'], weather_code: [73, null], temperature_2m_min: [-2, null], temperature_2m_max: [1, null], snowfall_sum: [2, null] } });
    expect(Object.keys(f.days)).toEqual(['2026-12-23']);
    expect(suggestions(Object.values(f.days)).map((s) => s.item.name)).toContain('Snow boots');
  });
  it('lists trip days', () => expect(dayRange('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']));
  it('uses the 24-hour clock in the trip zone', () => expect(nowIn('Europe/Berlin', new Date('2026-12-22T23:30:00Z'))).toEqual({ date: '2026-12-23', time: '00:30' }));
  it('blocks unsafe links', () => expect(safeUrl('javascript:alert(1)')).toBeUndefined());
  it('reorders by changing one rank', () => {
    const s = [1, 2, 3].map((n) => rec(String(n), '1', { rank: n }));
    expect(placeMove(s, s[0], s[2]).rank).toBe(4);
    expect(placeMove(s, s[2], s[0]).rank).toBe(0);
    expect(placeMove(s, s[0], s[1]).rank).toBe(2.5);
  });
  it('reminds to pack and check in', () => {
    const trip: any = { id: 't', name: 'Harz', startDate: '2026-12-23', travellerIds: [] };
    const hotel: any = { id: 'b', title: 'Inn', checkInDate: '2026-12-23', checkInTime: '15:00' };
    expect(reminders(trip, [], [], [], '2026-12-17')[0].text).toContain('Pack in 3 days');
    expect(reminders(trip, [], [hotel], [], '2026-12-22').map((r) => r.text)).toContain('Check-in tomorrow at 15:00: Inn');
    expect(ics(trip, [hotel])).toContain('DTSTART:20261223T150000');
  });
});
