import { createContext, useContext } from 'react';
import { Card, Suit } from './types';

// Jeux de cartes disponibles. Les images sont dans assets/cards/<id>/.
export const CARD_SETS = [
  { id: 'traditional', name: { fr: 'Traditionnel', en: 'Traditional', ar: 'تقليدية' } },
  { id: 'color', name: { fr: 'Moderne couleur', en: 'Modern colour', ar: 'عصرية ملونة' } },
  { id: 'cream', name: { fr: 'Moderne crème', en: 'Modern cream', ar: 'عصرية كريم' } },
] as const;

export type CardSetId = (typeof CARD_SETS)[number]['id'];
export const DEFAULT_CARD_SET: CardSetId = 'traditional';

export const isCardSetId = (value: string | null): value is CardSetId =>
  CARD_SETS.some(set => set.id === value);

const SUIT_FILES: Record<Suit, string> = {
  [Suit.Coins]: 'oros',
  [Suit.Cups]: 'copas',
  [Suit.Swords]: 'espadas',
  [Suit.Clubs]: 'bastos',
};

// Vite ajoute toutes les images à l'app : elles restent disponibles hors ligne.
const images = import.meta.glob<string>('./assets/cards/**/*.webp', { eager: true, query: '?url', import: 'default' });
export const CARD_BACK_URL = images['./assets/cards/back.webp'];
export const cardFileUrl = (set: CardSetId, name: string): string => images[`./assets/cards/${set}/${name}.webp`];
export const cardImageUrl = (set: CardSetId, card: Card): string =>
  cardFileUrl(set, `${SUIT_FILES[card.suit]}_${card.rank}`);

export const CardSetContext = createContext<CardSetId>(DEFAULT_CARD_SET);
export const useCardSet = (): CardSetId => useContext(CardSetContext);
