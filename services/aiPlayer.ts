import { Announcement, Card, Difficulty, GameState, PlayerId, Rank } from '../types';
import { RANKS } from '../constants';
import { nextPlayer } from './gameReducer';

// L'IA ne triche pas : elle ne regarde jamais la main adverse ni le paquet.
// Elle connaît sa main, le tapis, les cartes déjà prises et les annonces faites.
//
// Moyen et Difficile : on imagine des mains adverses possibles, on calcule pour chacune la
// meilleure suite de coups jusqu'à la fin de la donne, puis on garde la carte la meilleure en moyenne.

/** Nombre de mains adverses imaginées, part d'erreur volontaire, déduction d'après tes coups. */
interface Level { samples: number; noise: number; deduce: boolean }
const LEVELS: Record<Difficulty, Level> = {
  [Difficulty.Easy]: { samples: 0, noise: 0, deduce: false },
  [Difficulty.Medium]: { samples: 12, noise: 1.2, deduce: false },
  [Difficulty.Hard]: { samples: 500, noise: 0, deduce: true },
};
const TIME_LIMIT_MS = 250;

const ACE = 0;
const KING = 9;
const indexOf = (rank: Rank): number => RANKS.indexOf(rank);

/** Suite de cartes ramassées à partir d'un rang ; le tapis est un ensemble de rangs (bits). */
const captureMask = (table: number, rank: number): number => {
  let mask = 0;
  for (let r = rank; r <= KING && table & (1 << r); r++) mask |= 1 << r;
  return mask;
};
const countBits = (mask: number): number => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

interface Context {
  isLastDeal: boolean;
  aiDeals: boolean;
}

/**
 * Meilleur écart de points (IA moins adversaire) jusqu'à la fin de la donne.
 * Une carte prise vaut un demi-point d'écart, car seules les cartes au-delà de 20 comptent.
 */
const search = (
  ai: number[], opponent: number[], aiTurn: boolean, table: number, lastDiscard: number,
  lastTaker: number, lastRank: number, context: Context, alpha: number, beta: number,
): number => {
  if (ai.length === 0 && opponent.length === 0) {
    const left = countBits(table);
    // Les cartes laissées profitent à celui qui commence la donne suivante.
    if (!context.isLastDeal) return (context.aiDeals ? -0.12 : 0.12) * left;
    if (lastTaker === 0) return 0;
    let value = lastTaker * left * 0.5;
    const takerDeals = (lastTaker === 1) === context.aiDeals;
    if (!takerDeals || lastRank === KING) value += lastTaker * 5;
    else if (lastRank === ACE) value -= lastTaker * 5;
    return value;
  }
  const hand = aiTurn ? ai : opponent;
  if (hand.length === 0) return search(ai, opponent, !aiTurn, table, lastDiscard, lastTaker, lastRank, context, alpha, beta);

  const sign = aiTurn ? 1 : -1;
  let best = -Infinity * sign;
  for (let i = 0; i < hand.length; i++) {
    const rank = hand[i];
    if (hand.indexOf(rank) !== i) continue; // même rang : même résultat
    hand.splice(i, 1);
    const value = playRank(ai, opponent, aiTurn, rank, table, lastDiscard, lastTaker, lastRank, context, alpha, beta);
    hand.splice(i, 0, rank);
    if (aiTurn) { if (value > best) best = value; if (best > alpha) alpha = best; }
    else { if (value < best) best = value; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
};

const playRank = (
  ai: number[], opponent: number[], aiTurn: boolean, rank: number, table: number, lastDiscard: number,
  lastTaker: number, lastRank: number, context: Context, alpha: number, beta: number,
): number => {
  const taken = captureMask(table, rank);
  if (!taken) return search(ai, opponent, !aiTurn, table | (1 << rank), rank, lastTaker, lastRank, context, alpha, beta);
  const sign = aiTurn ? 1 : -1;
  const rest = table & ~taken;
  const gain = sign * ((countBits(taken) + 1) * 0.5 + (rank === lastDiscard ? 1 : 0) + (rest === 0 ? 1 : 0));
  return gain + search(ai, opponent, !aiTurn, rest, -1, sign, rank, context, alpha - gain, beta - gain);
};

const shuffle = <T,>(list: T[], count: number): void => {
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(Math.random() * (list.length - i));
    [list[i], list[j]] = [list[j], list[i]];
  }
};

/** La main imaginée est-elle compatible avec les annonces que l'adversaire a faites ? */
const matchesClaims = (cards: number[], claims: Announcement[], ranksKnown: boolean): boolean => {
  const counts = new Array<number>(10).fill(0);
  cards.forEach(r => counts[r]++);
  return claims.every(c => (ranksKnown ? counts[indexOf(c.rank)] >= c.count : counts.some(n => n >= c.count)));
};

// --- À 3 ou 4 joueurs -------------------------------------------------------
// Calculer tous les coups de tous les joueurs serait trop long. L'IA essaie toutes ses propres
// suites de coups, et suppose que chaque adversaire fait à son tour le coup qui rapporte le plus.

const CARD_VALUE = 0.6;

interface Table {
  hands: number[][]; // dans l'ordre du jeu ; 0 = l'IA qui réfléchit
  gains: number[];
  table: number;
  lastDiscard: number;
  lastTaker: number;
  lastRank: number;
  chainRank: number; // -1 : aucune suite de cartes pareilles à reprendre
  chainCount: number;
  chainHolder: number;
  chainCards: number;
}
const CHAIN_POINTS = [0, 0, 1, 5, 10];

/** Gain immédiat d'une carte, reprise de Bkhamsa ou de Baachra comprise. */
const immediateGain = (s: Table, rank: number): number => {
  if (rank === s.chainRank) return CHAIN_POINTS[s.chainCount + 1] + (s.chainCards + 1) * CARD_VALUE;
  const taken = captureMask(s.table, rank);
  if (!taken) return 0;
  return (countBits(taken) + 1) * CARD_VALUE + (rank === s.lastDiscard ? 1 : 0) + (s.table === taken ? 1 : 0);
};

const applyRank = (s: Table, seat: number, rank: number): void => {
  s.hands[seat].splice(s.hands[seat].indexOf(rank), 1);
  const gain = immediateGain(s, rank);
  if (rank === s.chainRank) {
    s.gains[s.chainHolder] -= CHAIN_POINTS[s.chainCount] + s.chainCards * CARD_VALUE;
    s.gains[seat] += gain;
    s.chainCount++;
    s.chainCards++;
    s.chainHolder = seat;
    if (s.chainCount >= s.hands.length) s.chainRank = -1;
    s.lastDiscard = -1;
  } else {
    const taken = captureMask(s.table, rank);
    if (!taken) {
      s.table |= 1 << rank;
      s.lastDiscard = rank;
      s.chainRank = -1;
      return;
    }
    s.gains[seat] += gain;
    s.chainRank = rank === s.lastDiscard ? rank : -1;
    s.chainCount = 2;
    s.chainCards = countBits(taken) + 1;
    s.chainHolder = seat;
    s.table &= ~taken;
    s.lastDiscard = -1;
  }
  s.lastTaker = seat;
  s.lastRank = rank;
};

const greedyRank = (s: Table, hand: number[]): number => {
  let best = hand[0];
  let bestValue = -1;
  for (const rank of hand) {
    // Sans prise possible, on pose de préférence une carte que l'on a en double.
    const value = immediateGain(s, rank) + (hand.indexOf(rank) !== hand.lastIndexOf(rank) ? 0.1 : 0);
    if (value > bestValue) { best = rank; bestValue = value; }
  }
  return best;
};

const cloneTable = (s: Table): Table => ({ ...s, hands: s.hands.map(h => [...h]), gains: [...s.gains] });

/** Meilleur résultat de l'IA jusqu'à la fin de la donne : son gain moins le gain moyen des autres. */
const searchMany = (s: Table, turn: number, dealerSeat: number, isLastDeal: boolean): number => {
  const seats = s.hands.length;
  let seat = turn;
  while (s.hands[seat].length > 0) {
    const hand = s.hands[seat];
    if (seat === 0 && hand.length > 1) {
      let best = -Infinity;
      for (const rank of new Set(hand)) {
        const copy = cloneTable(s);
        applyRank(copy, 0, rank);
        best = Math.max(best, searchMany(copy, 1, dealerSeat, isLastDeal));
      }
      return best;
    }
    applyRank(s, seat, seat === 0 ? hand[0] : greedyRank(s, hand));
    seat = (seat + 1) % seats;
  }
  if (isLastDeal && s.lastTaker >= 0) {
    s.gains[s.lastTaker] += countBits(s.table) * CARD_VALUE;
    if (s.lastTaker !== dealerSeat || s.lastRank === KING) s.gains[s.lastTaker] += 5;
    else if (s.lastRank === ACE) s.gains.forEach((_, i) => { if (i !== dealerSeat) s.gains[i] += 5; });
  }
  const others = s.gains.reduce((sum, g) => sum + g, 0) - s.gains[0];
  return s.gains[0] - others / (seats - 1);
};

// --- Choix de la carte ------------------------------------------------------

const chooseBySearch = (hand: Card[], state: GameState, aiId: PlayerId, { samples, noise, deduce }: Level): Card => {
  const ranks = hand.map(c => indexOf(c.rank));
  const options = [...new Set(ranks)];
  if (options.length === 1) return hand[0];

  // Adversaires dans l'ordre du jeu, à partir du joueur suivant.
  const opponents: PlayerId[] = [];
  for (let id = nextPlayer(state.order, aiId); id !== aiId; id = nextPlayer(state.order, id)) opponents.push(id);
  const seats: PlayerId[] = [aiId, ...opponents];

  // Cartes que l'IA n'a pas vues : toutes sauf sa main, le tapis et les cartes prises.
  const seen = new Set([...hand, ...state.table, ...state.order.flatMap(id => state.players[id].captured)].map(c => c.id));
  const unseen: number[] = [];
  RANKS.forEach((rank, r) => {
    const known = [...seen].filter(id => Number(id.split('-')[0]) === rank).length;
    for (let i = known; i < 4; i++) unseen.push(r);
  });

  // Les cartes annoncées ne sont connues que si au moins deux joueurs ont annoncé.
  const ranksKnown = state.order.filter(id => state.players[id].claimedAnnouncements.length > 0).length > 1;
  const facts = opponents.map(id => {
    const { hand: hidden, playedThisDeal: moves = [], claimedAnnouncements } = state.players[id];
    return {
      size: hidden.length, // le nombre de cartes est visible, pas leur valeur
      played: moves.map(m => indexOf(m.rank)),
      claims: claimedAnnouncements,
      // Déduction : qui pose une carte sans prendre n'a sans doute pas de quoi prendre.
      unlikely: new Set(deduce ? moves.flatMap(m => m.passed.map(indexOf)) : []),
    };
  });
  const hiddenCount = facts.reduce((sum, f) => sum + f.size, 0);
  const imagineHands = (): number[][] => {
    let guesses: number[][] = [];
    for (let attempt = 0; attempt < 40; attempt++) {
      shuffle(unseen, hiddenCount);
      let from = 0;
      guesses = facts.map(f => unseen.slice(from, (from += f.size)));
      const plausible = facts.every((f, i) =>
        (f.claims.length === 0 || matchesClaims([...guesses[i], ...f.played], f.claims, ranksKnown)) &&
        !(f.unlikely.size > 0 && guesses[i].some(r => f.unlikely.has(r) && Math.random() < 0.8)));
      if (plausible) break;
    }
    return guesses;
  };

  const table = state.table.reduce((mask, c) => mask | (1 << indexOf(c.rank)), 0);
  const lastDiscard = state.lastDiscardedCard ? indexOf(state.lastDiscardedCard.rank) : -1;
  const lastRank = state.lastCapture ? indexOf(state.lastCapture.card.rank) : -1;
  const isLastDeal = state.deck.length === 0;
  const chain = state.chain && state.chain.count < seats.length ? state.chain : null;

  const evaluate = (rank: number, guesses: number[][]): number => {
    const mine = [...ranks];
    if (opponents.length === 1) {
      mine.splice(mine.indexOf(rank), 1);
      const lastTaker = !state.lastCapture ? 0 : state.lastCapture.playerId === aiId ? 1 : -1;
      const context: Context = { isLastDeal, aiDeals: state.dealer === aiId };
      return playRank(mine, [...guesses[0]], true, rank, table, lastDiscard, lastTaker, lastRank, context, -Infinity, Infinity);
    }
    const s: Table = {
      hands: [mine, ...guesses.map(g => [...g])],
      gains: seats.map(() => 0),
      table, lastDiscard, lastRank,
      lastTaker: state.lastCapture ? seats.indexOf(state.lastCapture.playerId) : -1,
      chainRank: chain ? indexOf(chain.rank) : -1,
      chainCount: chain?.count ?? 0,
      chainHolder: chain ? seats.indexOf(chain.holder) : 0,
      chainCards: chain?.cards.length ?? 0,
    };
    applyRank(s, 0, rank);
    return searchMany(s, 1, seats.indexOf(state.dealer), isLastDeal);
  };

  const totals = options.map(() => 0);
  const start = Date.now();
  let done = 0;
  while (done < samples && (done < 20 || Date.now() - start < TIME_LIMIT_MS)) {
    const guesses = imagineHands();
    options.forEach((rank, i) => { totals[i] += evaluate(rank, guesses); });
    done++;
  }
  const scores = totals.map(total => total / done + (Math.random() - 0.5) * 2 * noise);
  return hand[ranks.indexOf(options[scores.indexOf(Math.max(...scores))])];
};

/** Débutant : fait la plus grosse prise possible, sinon joue au hasard, sans prévoir la suite. */
const chooseSimply = (hand: Card[], { table, chain, order }: GameState): Card => {
  const mask = table.reduce((m, c) => m | (1 << indexOf(c.rank)), 0);
  const size = (c: Card) =>
    chain && chain.count < order.length && chain.rank === c.rank
      ? chain.cards.length + 1
      : countBits(captureMask(mask, indexOf(c.rank)));
  const best = Math.max(...hand.map(size));
  const pool = Math.random() < 0.9 ? hand.filter(c => size(c) === best) : hand;
  return pool[Math.floor(Math.random() * pool.length)];
};

export const chooseCardToPlay = (
  hand: Card[], state: GameState, difficulty: Difficulty, aiId: PlayerId = 'ai',
): { card: Card; target?: Card } => {
  if (hand.length === 0) throw new Error('AI has no cards to play.');
  const level = LEVELS[difficulty];
  const card = level.samples === 0 ? chooseSimply(hand, state) : chooseBySearch(hand, state, aiId, level);
  return { card, target: state.table.find(t => t.rank === card.rank) };
};
