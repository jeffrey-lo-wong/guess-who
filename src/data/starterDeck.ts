import type { Deck } from '../types';

const STARTER_NAMES = [
  'Maya',
  'Oliver',
  'Chloe',
  'Mateo',
  'Hana',
  'Lucas',
  'Priya',
  'Noah',
  'Sienna',
  'Theo',
  'Amara',
  'Leo',
  'Freya',
  'Ethan',
  'Naomi',
  'Julian',
  'Camila',
  'Kai',
  'Elena',
  'Samir',
];

export function createStarterDeck(): Deck {
  return {
    id: 'starter-cozy-friends',
    name: 'Example Friends Deck',
    isStarter: true,
    updatedAt: Date.now(),
    cards: STARTER_NAMES.map((name, idx) => ({
      id: `starter_${idx}_${name.toLowerCase()}`,
      name,
      colorIndex: idx % 10,
    })),
  };
}
