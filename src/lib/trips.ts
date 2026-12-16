import { db } from './db';
import type { Rec, Stop, Template, Trip } from './model';
import { addPacking, make, save } from './store';
import { addDays, deviceZone, diffDays, nowIn, uid } from './util';

const live = async (tripId: string) => (await db.records.where('tripId').equals(tripId).toArray()).filter((r) => !r.deletedAt);

/** Copy of a trip with the itinerary, an unticked packing list and the planned budget. */
export async function duplicateTrip(trip: Trip) {
  const copy = make('trip', { ...trip, id: uid(), name: `${trip.name} (copy)`, archived: false, example: false });
  const out: Rec[] = [copy];
  for (const r of await live(trip.id)) {
    if (r.kind === 'stop') out.push(make('stop', { ...r, id: uid(), tripId: copy.id }));
    if (r.kind === 'packing') out.push(make('packing', { ...r, id: `pk:${copy.id}:${uid()}`, tripId: copy.id, done: false, doneAt: undefined }));
    if (r.kind === 'budget') out.push(make('budget', { ...r, id: `bl:${copy.id}:${r.category}`, tripId: copy.id }));
  }
  await save(...out);
}

export async function saveAsTemplate(trip: Trip, name: string) {
  const recs = await live(trip.id);
  const stops = recs.filter((r): r is Stop => r.kind === 'stop');
  await save(make('template', {
    type: 'trip', name,
    days: trip.startDate && trip.endDate ? diffDays(trip.startDate, trip.endDate) : 0,
    items: recs.flatMap((r) => (r.kind === 'packing' ? [{ name: r.name, category: r.category, travellerId: r.travellerId }] : [])),
    stops: stops.map((s) => ({
      dayOffset: s.date && trip.startDate ? diffDays(trip.startDate, s.date) : undefined,
      time: s.time, rank: s.rank, title: s.title, place: s.place, address: s.address, lat: s.lat, lon: s.lon, notes: s.notes,
    })),
  }));
}

export async function tripFromTemplate(trip: Trip, tpl: Template) {
  await save(...(tpl.stops ?? []).map(({ dayOffset, ...s }) =>
    make('stop', { ...s, tripId: trip.id, date: dayOffset !== undefined && trip.startDate ? addDays(trip.startDate, dayOffset) : undefined })));
  for (const travellerId of trip.travellerIds) {
    await addPacking(trip.id, [travellerId], tpl.items.filter((i) => i.travellerId === travellerId));
  }
}

/** Entirely fictional, clearly labelled, and deletable. */
export async function createExampleTrip() {
  const start = addDays(nowIn().date, 10);
  const adult = make('traveller', { name: 'Example adult', ageGroup: 'adult' });
  const child = make('traveller', { name: 'Example child', ageGroup: 'school' });
  const trip = make('trip', {
    name: 'Example trip', place: 'Harz', lat: 51.8, lon: 10.62, startDate: start, endDate: addDays(start, 2), timeZone: deviceZone(),
    travellerIds: [adult.id, child.id], homeCurrency: 'EUR', rates: {}, example: true,
  });
  await save(adult, child, trip,
    make('stop', { tripId: trip.id, date: start, time: '12:00', rank: 1, title: 'Arrive and check in', place: 'Wernigerode', lat: 51.835, lon: 10.7845 }),
    make('stop', { tripId: trip.id, date: addDays(start, 1), time: '10:00', rank: 1, title: 'Steam railway', place: 'Drei Annen Hohne', lat: 51.77, lon: 10.73, openToVote: true }),
    make('stop', { tripId: trip.id, date: addDays(start, 2), rank: 1, title: 'Drive home' }),
  );
  await addPacking(trip.id, [adult.id, child.id], [{ name: 'Warm hat', category: 'Clothes' }, { name: 'Gloves', category: 'Clothes' }]);
}

