import { Suit, Rank } from './types';

export const SUITS: Suit[] = [Suit.Coins, Suit.Cups, Suit.Swords, Suit.Clubs];
export const RANKS: Rank[] = [
  Rank.Ace, Rank.Two, Rank.Three, Rank.Four, Rank.Five, Rank.Six, Rank.Seven,
  Rank.Jack, Rank.Knight, Rank.King,
];

export const WINNING_SCORE = 41;
export const LOG_LIMIT = 25;

/** En ligne : temps pour jouer une carte. Ensuite, l'IA joue à la place du joueur. */
export const TURN_SECONDS = 30;
