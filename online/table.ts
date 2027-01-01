import { Announcement, Card, Difficulty, GamePhase, GameState, Player, PlayerId, Rank, Suit } from '../types';
import { gameReducer, initialState, SEATS } from '../services/gameReducer';
import { chooseCardToPlay } from '../services/aiPlayer';
import { TURN_SECONDS } from '../constants';

// Arbitre d'une table en ligne. Ce code tourne sur le serveur : lui seul connaît toutes les cartes.
// Aucun accès réseau ici ; l'heure est toujours reçue en paramètre, pour pouvoir tout tester.

export const TURN_MS = TURN_SECONDS * 1000;
export const BOT_MS = 1_800;
export const SUMMARY_MS = 20_000;
const DEAL_MS = 2_500;  // temps laissé à l'animation de la donne
const BURST_MS = 2_000; // temps laissé à l'animation Ronda, Bouahed, Missa…
const NAME_LENGTH = 14;

export interface Seat {
  userId: string | null; // null : place libre (salon) ou IA (partie)
  name: string;
  away: boolean; // absent : une IA faible joue à sa place, au plus jusqu'à la fin de la manche
  left?: boolean; // a quitté la partie ; il peut encore revenir avec le code
}

export interface OnlineTable {
  id: string;
  code: string;
  size: number;
  hostId: string;
  status: 'lobby' | 'playing' | 'finished';
  seats: Seat[];
  state: GameState | null;
  ready: string[]; // joueurs prêts pour la manche suivante
  deadline: number | null;
  version: number;
  step?: Step | null;
}

/** Ce qui vient de se passer, pour que les téléphones puissent l'animer. */
export interface Step {
  move?: { by: PlayerId; card: Card; taken: Card[]; stolen?: { from: PlayerId; cards: Card[] } };
  dealt: boolean;
}

export type Intent =
  | { type: 'start'; botName: string }
  | { type: 'announce'; rank: Rank; count: 2 | 3 }
  | { type: 'play'; cardId: string; targetId?: string }
  | { type: 'ready' }
  | { type: 'back' }
  | { type: 'tick' }
  | { type: 'leave' };

export type OnlineErrorCode = 'not_found' | 'full' | 'name_taken' | 'already_started' | 'not_host' | 'not_seated' | 'illegal' | 'bad_request' | 'busy';
export class OnlineError extends Error {
  constructor(public code: OnlineErrorCode) { super(code); }
}

const cleanName = (name: unknown): string => {
  const text = typeof name === 'string' ? name.replace(/[\p{C}<>]/gu, '').trim() : '';
  return Array.from(text).slice(0, NAME_LENGTH).join('') || 'Ronda';
};

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O, 1/I/L
export const newCode = (): string =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), n => CODE_LETTERS[n % CODE_LETTERS.length]).join('');

export const createTable = (id: string, code: string, size: number, userId: string, name: string): OnlineTable => {
  if (![2, 3, 4].includes(size)) throw new OnlineError('bad_request');
  return {
    id, code, size, hostId: userId, status: 'lobby',
    seats: Array.from({ length: size }, (_, i) => ({ userId: i ? null : userId, name: i ? '' : cleanName(name), away: false })),
    state: null, ready: [], deadline: null, version: 1,
  };
};

export const joinTable = (table: OnlineTable, userId: string, name: string, now = 0): OnlineTable => {
  const mine = table.seats.findIndex(s => s.userId === userId);
  if (mine >= 0) return comeBack(table, mine, now);
  if (table.status !== 'lobby') throw new OnlineError('already_started');
  const free = table.seats.findIndex(s => !s.userId);
  if (free < 0) throw new OnlineError('full');
  const wanted = cleanName(name);
  if (table.seats.some(s => s.userId && s.name.toLowerCase() === wanted.toLowerCase())) throw new OnlineError('name_taken');
  return bump(table, { seats: table.seats.map((s, i) => (i === free ? { userId, name: wanted, away: false } : s)) });
};

const bump = (table: OnlineTable, patch: Partial<OnlineTable>): OnlineTable => ({ ...table, step: null, ...patch, version: table.version + 1 });
const seatIndex = (id: PlayerId): number => SEATS.indexOf(id);
const isTurn = (state: GameState): boolean => state.phase === GamePhase.PlayerTurn || state.phase === GamePhase.AITurn;

const describeMove = (before: GameState, after: GameState, { by, card }: { by: PlayerId; card: Card }): Step['move'] => {
  const stolen = before.chain && after.chain && after.chain.count > before.chain.count && after.chain.holder === by;
  return {
    by, card,
    taken: before.table.filter(c => !after.table.some(x => x.id === c.id)),
    stolen: stolen ? { from: before.chain!.holder, cards: before.chain!.cards } : undefined,
  };
};

/** Le joueur reprend sa place ; si c'est son tour, il a tout son temps. */
const comeBack = (table: OnlineTable, index: number, now: number): OnlineTable => {
  if (!table.seats[index].away) return table;
  const seats = table.seats.map((s, i) => (i === index ? { ...s, away: false, left: false } : s));
  const myTurn = table.status === 'playing' && isTurn(table.state!) && seatIndex(table.state!.currentPlayer) === index;
  return bump(table, { seats, ...(myTurn && { deadline: now + TURN_MS }) });
};

/** Fin de la partie. Les absents perdent par abandon, quel que soit le score que l'IA a fait pour eux. */
const finish = (table: OnlineTable, state: GameState, step: Step | null = null): OnlineTable => {
  const absent = SEATS.slice(0, table.size).filter((_, i) => table.seats[i].away);
  const forfeits = absent.length < table.size ? absent : []; // tout le monde est parti : le score décide
  const host = table.seats.find(s => s.userId === table.hostId && !s.away) ?? table.seats.find(s => s.userId && !s.away);
  const log = [...forfeits.map(id => ({ k: 'forfeit', p: { name: state.players[id].name } })), ...state.log];
  return bump(table, {
    state: { ...state, phase: GamePhase.GameOver, forfeits, log }, step,
    status: 'finished', deadline: null, hostId: host?.userId ?? table.hostId,
  });
};

/** Enchaîne les étapes automatiques, puis fixe l'heure limite de la prochaine action. */
const settle = (table: OnlineTable, before: GameState | null, start: GameState, now: number, played?: { by: PlayerId; card: Card }): OnlineTable => {
  let state = start;
  let dealt = false;
  for (;;) {
    if (state.phase === GamePhase.TurnTransition) state = gameReducer(state, { type: 'END_TURN' });
    else if (state.phase === GamePhase.Dealing) state = gameReducer(state, { type: 'PREPARE_DEAL' });
    else if (state.phase === GamePhase.DealingAnimation) { state = gameReducer(state, { type: 'COMPLETE_DEAL' }); dealt = true; }
    else if (state.phase === GamePhase.RoundOver) state = gameReducer(state, { type: 'END_ROUND' });
    else break;
  }
  const step: Step = { move: played && describeMove(before!, start, played), dealt };
  if (state.phase === GamePhase.GameOver) return finish(table, state, step);
  if (state.phase === GamePhase.RoundSummary && table.seats.some(s => s.left)) return finish(table, state, step);
  if (state.phase === GamePhase.RoundSummary) return bump(table, { state, step, ready: [], deadline: now + SUMMARY_MS });

  const seat = table.seats[seatIndex(state.currentPlayer)];
  // Une seule vignette par coup, même pour Bouahed et Missa ensemble (B'Zouje).
  const bursts = [state.lastAnnouncement?.id, state.lastBouahed?.id, state.lastMissa?.id]
    .some(id => id && id > (before?.eventSeq ?? 0)) ? 1 : 0;
  const wait = (seat.userId && !seat.away ? TURN_MS : BOT_MS) + (dealt ? DEAL_MS : 0) + bursts * BURST_MS;
  return bump(table, { state, step, ready: [], deadline: now + wait });
};

const nextRound = (table: OnlineTable, now: number): OnlineTable =>
  settle(table, table.state, gameReducer(table.state!, { type: 'START_NEW_ROUND' }), now);

/** L'IA joue pour une place vide. Pour un absent, elle est faible et n'annonce rien : partir ne doit pas aider. */
const botMove = (table: OnlineTable, now: number): OnlineTable => {
  const state = table.state!;
  const playerId = state.currentPlayer;
  const me = state.players[playerId];
  const absent = !!table.seats[seatIndex(playerId)].userId;
  const announcement = !absent && me.potentialAnnouncements.find(a => !me.claimedAnnouncements.some(c => c.rank === a.rank && c.count === a.count));
  if (announcement) return settle(table, state, gameReducer(state, { type: 'ANNOUNCE', payload: { playerId, ...announcement } }), now);
  const { card, target } = chooseCardToPlay(me.hand, state, absent ? Difficulty.Easy : Difficulty.Medium, playerId);
  return settle(table, state, gameReducer(state, { type: 'PLAY_CARD', payload: { playerId, card, targetCard: target } }), now, { by: playerId, card });
};

const startGame = (table: OnlineTable, botName: string, now: number): OnlineTable => {
  let bots = 0;
  // Revanche : les absents sont remplacés par de vraies IA.
  const seats: Seat[] = table.seats.map(s => (s.userId && !s.away ? s : { userId: null, name: `${cleanName(botName)} ${++bots}`, away: false }));
  const fresh = gameReducer(table.state ?? initialState, {
    type: 'START_NEW_GAME',
    payload: { playerName: seats[0].name, aiNames: seats.slice(1).map(s => s.name) },
  });
  const dealer = fresh.order[crypto.getRandomValues(new Uint32Array(1))[0] % fresh.order.length];
  const state = { ...fresh, dealer, log: [{ k: 'newGame', p: { name: fresh.players[dealer].name } }] };
  return settle({ ...table, seats, status: 'playing' }, null, state, now);
};

const leave = (table: OnlineTable, index: number, now: number): OnlineTable => {
  const playing = table.status === 'playing';
  const seats: Seat[] = table.seats.map((s, i) => (
    i !== index ? s
      : playing ? { ...s, away: true, left: true }
      : { userId: null, name: table.status === 'lobby' ? '' : s.name, away: false }));
  const host = seats.find(s => s.userId && !s.left);
  if (!host) return bump(table, { seats, status: 'finished', deadline: null });
  const hostId = seats.some(s => s.userId === table.hostId && !s.left) ? table.hostId : host.userId!;
  const left = bump(table, { seats, hostId });
  if (!playing) return left;
  if (left.state!.phase === GamePhase.RoundSummary) return finish(left, left.state!);
  // Si c'était son tour, l'IA prend le relais rapidement.
  return isTurn(left.state!) && seatIndex(left.state!.currentPlayer) === index
    ? { ...left, deadline: Math.min(left.deadline ?? Infinity, now + BOT_MS) }
    : left;
};

/** Applique la demande d'un joueur. Lève OnlineError si elle est interdite. */
export const applyIntent = (table: OnlineTable, userId: string, intent: Intent, now: number): OnlineTable => {
  const index = table.seats.findIndex(s => s.userId === userId);
  if (index < 0) throw new OnlineError('not_seated');
  if (intent.type === 'leave') return leave(table, index, now);

  if (intent.type === 'start') {
    if (userId !== table.hostId) throw new OnlineError('not_host');
    if (table.status === 'playing') throw new OnlineError('already_started');
    return startGame(table, intent.botName, now); // sert aussi pour la revanche
  }

  const { state } = table;
  if (table.status !== 'playing' || !state) {
    if (intent.type === 'back') return comeBack(table, index, now);
    if (intent.type === 'tick') return table;
    throw new OnlineError('illegal');
  }

  if (intent.type === 'tick') {
    // N'importe quel joueur peut signaler que le temps est écoulé ; seule l'heure du serveur compte.
    if (!table.deadline || now < table.deadline) return table;
    if (state.phase === GamePhase.RoundSummary) return table.seats.some(s => s.away) ? finish(table, state) : nextRound(table, now);
    const late = seatIndex(state.currentPlayer);
    const seats = table.seats.map((s, i) => (i === late && s.userId ? { ...s, away: true } : s));
    return botMove({ ...table, seats }, now);
  }

  if (intent.type === 'back') return comeBack(table, index, now);
  const present = table.seats[index].away
    ? { ...table, seats: table.seats.map((s, i) => (i === index ? { ...s, away: false, left: false } : s)) }
    : table;

  if (intent.type === 'ready') {
    if (state.phase !== GamePhase.RoundSummary || table.ready.includes(userId)) return table;
    const ready = [...table.ready, userId];
    // Un absent a jusqu'à la fin du délai pour revenir ; ensuite, il perd par abandon.
    const waiting = present.seats.some(s => s.userId && (s.away || !ready.includes(s.userId)));
    return waiting ? bump(present, { ready }) : nextRound(present, now);
  }

  const playerId = SEATS[index];
  let after: GameState;
  let played: { by: PlayerId; card: Card } | undefined;
  if (intent.type === 'announce') {
    after = gameReducer(state, { type: 'ANNOUNCE', payload: { playerId, rank: intent.rank, count: intent.count } });
  } else if (intent.type === 'play') {
    const card = state.players[playerId].hand.find(c => c.id === intent.cardId);
    const targetCard = intent.targetId ? state.table.find(c => c.id === intent.targetId) : undefined;
    if (!card || (intent.targetId && !targetCard)) throw new OnlineError('illegal');
    after = gameReducer(state, { type: 'PLAY_CARD', payload: { playerId, card, targetCard } });
    played = { by: playerId, card };
  } else {
    throw new OnlineError('bad_request');
  }
  if (after === state) throw new OnlineError('illegal'); // le moteur a refusé le coup
  return settle(present, state, after, now, played);
};

// --- Ce que voit un joueur ---------------------------------------------------

export interface TableView {
  id: string;
  code: string;
  size: number;
  status: OnlineTable['status'];
  isHost: boolean;
  version: number;
  /** Dans le sens horaire, le joueur qui regarde en premier. */
  seats: { name: string; kind: 'human' | 'bot' | 'free'; away: boolean; left: boolean; ready: boolean }[];
  state: GameState | null;
  deadline: number | null;
  now: number;
  step: Step | null;
}

/** Carte dont on ne connaît que l'existence. */
const HIDDEN_RANK = 0 as Rank;
const hide = (cards: Card[], label: string): Card[] =>
  cards.map((_, i) => ({ id: `hidden-${label}-${i}`, rank: HIDDEN_RANK, suit: Suit.Coins }));

/**
 * Vue d'un joueur : il est toujours « player », les autres suivent dans le sens horaire.
 * Les mains adverses, le paquet et les annonces secrètes sont remplacés avant l'envoi.
 */
export const viewFor = (table: OnlineTable, userId: string, now: number): TableView => {
  const me = table.seats.findIndex(s => s.userId === userId);
  if (me < 0) throw new OnlineError('not_seated');
  const n = table.size;
  const turned = Array.from({ length: n }, (_, i) => (me + i) % n);
  const base: TableView = {
    id: table.id, code: table.code, size: n, status: table.status, isHost: table.hostId === userId, version: table.version,
    seats: turned.map(i => {
      const s = table.seats[i];
      return {
        name: s.name,
        kind: s.userId ? 'human' : table.status === 'lobby' ? 'free' : 'bot',
        away: s.away,
        left: !!s.left,
        ready: !!s.userId && table.ready.includes(s.userId),
      };
    }),
    state: null, deadline: table.deadline, now, step: null,
  };
  const s = table.state;
  if (!s) return base;

  const rename = (id: PlayerId): PlayerId => SEATS[(seatIndex(id) - me + n) % n];
  const revealed = s.order.filter(id => s.players[id].claimedAnnouncements.length > 0).length > 1;
  const players: Record<string, Player> = {};
  s.order.forEach(id => {
    const p = s.players[id];
    const newId = rename(id);
    const mine = newId === 'player';
    const secretClaims = (list: Announcement[]) => (mine || revealed ? list : list.map(a => ({ ...a, rank: HIDDEN_RANK })));
    players[newId] = {
      id: newId, name: p.name, score: p.score,
      hand: mine ? p.hand : hide(p.hand, `${newId}-hand`),
      captured: hide(p.captured, `${newId}-captured`), // le nombre est public, le détail se retient de tête
      potentialAnnouncements: mine ? p.potentialAnnouncements : [],
      claimedAnnouncements: secretClaims(p.claimedAnnouncements),
      hasPlayedThisDeal: p.hasPlayedThisDeal,
      lastScoreAddition: p.lastScoreAddition,
    };
  });
  const currentPlayer = rename(s.currentPlayer);
  const move = table.step?.move;
  return {
    ...base,
    step: table.step ? {
      dealt: table.step.dealt,
      move: move && { ...move, by: rename(move.by), stolen: move.stolen && { from: rename(move.stolen.from), cards: move.stolen.cards } },
    } : null,
    // Chaque champ est choisi un par un : un nouveau champ du moteur n'est jamais envoyé par oubli.
    state: {
      order: SEATS.slice(0, n),
      deck: hide(s.deck, 'deck'),
      table: s.table,
      players,
      currentPlayer,
      dealer: rename(s.dealer),
      phase: isTurn(s) ? (currentPlayer === 'player' ? GamePhase.PlayerTurn : GamePhase.AITurn) : s.phase,
      lastCapture: s.lastCapture && { playerId: rename(s.lastCapture.playerId), card: s.lastCapture.card },
      log: s.log,
      roundScoringLog: s.roundScoringLog,
      announcementAwards: Object.fromEntries(Object.entries(s.announcementAwards).map(([id, points]) => [rename(id as PlayerId), points])),
      eventSeq: s.eventSeq,
      lastAnnouncement: s.lastAnnouncement,
      lastMissa: s.lastMissa,
      lastBouahed: s.lastBouahed,
      lastDiscardedCard: s.lastDiscardedCard,
      chain: s.chain && { ...s.chain, holder: rename(s.chain.holder) },
      forfeits: s.forfeits?.map(rename),
    },
  };
};
