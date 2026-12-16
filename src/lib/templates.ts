import type { TemplateItem } from './model';

const t = (category: string, ...names: string[]): TemplateItem[] => names.map((name) => ({ category, name }));

export const BUILTIN_TEMPLATES: { id: string; name: string; items: TemplateItem[] }[] = [
  { id: 'winter', name: 'Winter trip', items: [
    ...t('Clothes', 'Winter jacket', 'Warm jumper', 'Thermal underwear', 'Snow boots', 'Warm socks', 'Warm hat', 'Gloves', 'Scarf', 'Pyjamas', 'Underwear', 'Trousers'),
    ...t('Toiletries', 'Toothbrush', 'Toothpaste', 'Lip balm', 'Moisturiser'),
    ...t('Health', 'Medicines', 'Health insurance card'),
    ...t('Documents', 'ID card or passport'),
    ...t('Electronics', 'Phone charger', 'Power bank') ] },
  { id: 'summer', name: 'Summer trip', items: [
    ...t('Clothes', 'T-shirts', 'Shorts', 'Swimwear', 'Sandals', 'Sun hat', 'Light jacket', 'Underwear', 'Socks', 'Pyjamas'),
    ...t('Toiletries', 'Toothbrush', 'Toothpaste', 'Sun cream', 'Insect repellent'),
    ...t('Health', 'Medicines', 'Health insurance card'),
    ...t('Documents', 'ID card or passport'),
    ...t('Electronics', 'Phone charger') ] },
  { id: 'toddler', name: 'Trip with a toddler', items: [
    ...t('Kids', 'Nappies', 'Wipes', 'Spare clothes', 'Sippy cup', 'Snacks', 'Comfort toy', 'Buggy', 'Child car seat', 'Night light'),
    ...t('Health', "Children's fever medicine", 'Thermometer', 'Plasters') ] },
  { id: 'school', name: 'Trip with a school-age child', items: [
    ...t('Kids', 'Favourite book', 'Small games', 'Colouring set', 'Headphones', 'Water bottle', 'Small backpack', 'Booster seat'),
    ...t('Health', 'Plasters') ] },
  { id: 'flight', name: 'Flight with children', items: [
    ...t('Documents', 'Passport', 'Boarding pass'),
    ...t('Kids', 'Spare clothes in hand luggage', 'Snacks', 'Chewing gum or lollipop for take-off', 'Headphones', 'Travel blanket', 'Quiet activity'),
    ...t('Health', 'Medicines in hand luggage') ] },
  { id: 'cabin', name: 'Cabin or holiday-home stay', items: [
    ...t('Household', 'Towels', 'Bed linen', 'Tea towels', 'Dishwasher tabs', 'Bin bags', 'Toilet paper', 'Coffee or tea', 'Salt, oil and spices', 'Torch', 'First-aid kit', 'Board games') ] },
];
