export type AgeGroup = 'adult' | 'school' | 'toddler';
export type Money = { amountMinor: number; currency: string };

export interface Base {
  id: string;
  tripId?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  deletedAt?: string;
}
export interface Trip extends Base {
  kind: 'trip';
  name: string; place?: string; lat?: number; lon?: number;
  startDate?: string; endDate?: string; timeZone?: string;
  travellerIds: string[]; homeCurrency: string; rates: Record<string, number>;
  archived?: boolean; example?: boolean;
}
export interface Traveller extends Base { kind: 'traveller'; name: string; ageGroup: AgeGroup }
export interface Stop extends Base {
  kind: 'stop';
  date?: string; time?: string; rank: number; title: string; place?: string; address?: string;
  lat?: number; lon?: number; notes?: string; cost?: Money; bookingUrl?: string; openToVote?: boolean;
}
export interface Vote extends Base { kind: 'vote'; stopId: string; travellerId: string; value: 'up' | 'down' | 'none' }
export interface PackingItem extends Base {
  kind: 'packing';
  travellerId: string; category: string; name: string; qty?: number; done: boolean; doneAt?: string;
}
export interface TemplateItem { name: string; category: string }
export interface TemplateStop { dayOffset?: number; time?: string; rank: number; title: string; place?: string; address?: string; lat?: number; lon?: number; notes?: string }
export interface Template extends Base {
  kind: 'template';
  type: 'packing' | 'trip';
  name: string;
  items: (TemplateItem & { travellerId?: string })[];
  stops?: TemplateStop[];
  days?: number;
}
export interface BudgetLine extends Base { kind: 'budget'; category: string; planned?: Money }
export interface Expense extends Base {
  kind: 'expense';
  category: string; amount: Money; paidBy: string; sharedBy: string[]; date?: string; note?: string;
}
export interface Booking extends Base {
  kind: 'booking';
  type: 'hotel' | 'train' | 'ticket' | 'other'; title: string; confirmationNo?: string;
  checkInDate?: string; checkInTime?: string; checkOutDate?: string; checkOutTime?: string;
  address?: string; phone?: string; attachmentIds: string[];
}
export interface Doc extends Base {
  kind: 'document';
  type: 'passport' | 'insurance' | 'ticket' | 'other'; title: string; travellerId?: string;
  number?: string; expiresOn?: string; attachmentIds: string[];
}
/** A weather suggestion the user chose to ignore. */
export interface Dismissal extends Base { kind: 'dismissal'; name: string }

export type Rec = Trip | Traveller | Stop | Vote | PackingItem | Template | BudgetLine | Expense | Booking | Doc | Dismissal;
export type Kind = Rec['kind'];
export type OfKind<K extends Kind> = Extract<Rec, { kind: K }>;

export interface Attachment { id: string; fileName: string; mimeType: string; size: number; blob: Blob; updatedAt: string }

export const BUDGET_CATEGORIES = ['Stay', 'Transport', 'Food', 'Activities', 'Shopping', 'Other'];
export const PACKING_CATEGORIES = ['Clothes', 'Toiletries', 'Health', 'Documents', 'Electronics', 'Kids', 'Household', 'Other'];
export const CURRENCIES = ['EUR', 'CHF', 'USD', 'GBP', 'INR', 'DKK', 'SEK', 'NOK', 'PLN', 'CZK'];
