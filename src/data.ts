import { createContext, useContext } from 'react';
import type { Kind, OfKind, Rec, Trip, Traveller } from './lib/model';

export const DataContext = createContext<Rec[]>([]);
const useAll = () => useContext(DataContext);

/** Live, non-deleted records of one kind, optionally for one trip. */
export function useRecords<K extends Kind>(kind: K, tripId?: string): OfKind<K>[] {
  return useAll().filter((r): r is OfKind<K> => r.kind === kind && !r.deletedAt && (tripId === undefined || r.tripId === tripId));
}
export function useTrip(id: string): Trip | undefined {
  return useRecords('trip').find((t) => t.id === id);
}
/** Travellers on a trip, in the order chosen. */
export function useTripTravellers(trip: Trip): Traveller[] {
  const all = useRecords('traveller');
  return trip.travellerIds.map((id) => all.find((t) => t.id === id)).filter((t): t is Traveller => !!t);
}
