
import { Card, Suit, Rank, Player, PlayerId, Capture, LogEntry } from '../types';
import { SUITS, RANKS } from '../constants';

export const createDeck = (): Card[] => {
  return SUITS.flatMap(suit =>
    RANKS.map(rank => ({
      id: `${rank}-${suit}`,
      suit,
      rank,
    }))
  );
};

/** Tirage imprévisible et équitable, indispensable pour les parties en ligne. */
const randomBelow = (max: number): number => {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= limit);
  return buffer[0] % max;
};

export const shuffleDeck = (deck: Card[]): Card[] => {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const getNextRank = (rank: Rank): Rank | null => {
  const rankOrder = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const currentIndex = rankOrder.indexOf(rank);
  if (currentIndex === -1 || currentIndex === rankOrder.length - 1) {
    return null;
  }
  return rankOrder[currentIndex + 1] as Rank;
};

export const findCaptureSequence = (
  matchCard: Card,
  table: Card[]
): Card[] => {
  let sequence: Card[] = [];
  let currentRank: Rank | null = matchCard.rank;

  const sortedTable = [...table].sort((a,b) => a.rank - b.rank);

  while (currentRank) {
    const nextRank = getNextRank(currentRank);
    if (!nextRank) break;

    const nextCardInSequence = sortedTable.find(c => c.rank === nextRank);
    if (nextCardInSequence) {
      sequence.push(nextCardInSequence);
      currentRank = nextRank;
    } else {
      break;
    }
  }
  return sequence;
};

/** Cartes à dépasser pour marquer en fin de manche, selon le nombre de joueurs. */
export const CARDS_BASE: Record<number, number> = { 2: 20, 3: 13, 4: 10 };

export const calculateRoundScores = (
  order: PlayerId[],
  players: Record<string, Player>,
  dealer: PlayerId,
  lastCapture: Capture | null,
  eventId: number,
): { updatedPlayers: Record<string, Player>; log: LogEntry[] } => {
  const log: LogEntry[] = [];
  const added: Partial<Record<PlayerId, number>> = {};
  const give = (id: PlayerId, points: number) => { added[id] = (added[id] ?? 0) + points; };
  const name = (id: PlayerId) => players[id].name;

  // 1. L9a3a : la dernière prise revient en principe au donneur.
  if (!lastCapture) {
    log.push({ k: 'l9_nocapture' });
  } else if (lastCapture.playerId !== dealer) {
    give(lastCapture.playerId, 5);
    log.push({ k: 'l9_nondealer', p: { name: name(lastCapture.playerId) } });
  } else if (lastCapture.card.rank === Rank.King) {
    give(dealer, 5);
    log.push({ k: 'l9_king', p: { name: name(dealer) } });
  } else if (lastCapture.card.rank === Rank.Ace) {
    const opponents = order.filter(id => id !== dealer);
    opponents.forEach(id => give(id, 5));
    log.push({ k: 'l9_ace', p: { name: opponents.map(name).join(', '), other: name(dealer) } });
  } else {
    log.push({ k: 'l9_none', p: { name: name(dealer) } });
  }

  // 2. Un point par carte prise au-delà de 20, 13 ou 10.
  const base = CARDS_BASE[order.length];
  const rich = order.filter(id => players[id].captured.length > base);
  rich.forEach(id => {
    const n = players[id].captured.length;
    give(id, n - base);
    log.push({ k: 'cards', p: { name: name(id), n, points: n - base } });
  });
  if (rich.length === 0) log.push({ k: 'cardsTie', p: { n: base } });

  const updatedPlayers = { ...players };
  order.forEach(id => {
    const points = added[id] ?? 0;
    if (points > 0) updatedPlayers[id] = { ...players[id], score: players[id].score + points, lastScoreAddition: { points, timestamp: eventId } };
  });
  return { updatedPlayers, log };
};
