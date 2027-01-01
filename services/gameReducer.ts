import { Card, GameAction, GamePhase, GameState, LogEntry, MatchChain, Player, PlayerId, Rank } from '../types';
import { LOG_LIMIT, WINNING_SCORE } from '../constants';
import { calculateRoundScores, createDeck, findCaptureSequence, shuffleDeck } from './gameLogic';
import { findAnnouncementsInHand, resolveAnnouncements, announcementPoints } from './announcements';

// Moteur du jeu : aucune dépendance à l'affichage, aucune modification de l'état reçu.

export const SEATS: PlayerId[] = ['player', 'ai', 'ai2', 'ai3'];
const DECK_SIZE = 40;

/** Joueur suivant, dans le sens horaire. */
export const nextPlayer = (order: PlayerId[], id: PlayerId): PlayerId => order[(order.indexOf(id) + 1) % order.length];

/**
 * Cartes par joueur, pour que les 40 cartes tombent juste.
 * À 2 : toujours 4. À 3 : 4 cartes sur le tapis, puis 3 par 3. À 4 : une donne de 4, puis 3 par 3.
 */
export const cardsPerDeal = (playerCount: number, isFirstDeal: boolean): number =>
  playerCount === 2 || (playerCount === 4 && isFirstDeal) ? 4 : 3;

/** Quatre cartes de rangs différents pour ouvrir le tapis à 3 joueurs ; les doubles retournent dans le paquet. */
const openTable = (deck: Card[]): { table: Card[]; deck: Card[] } => {
  const table: Card[] = [];
  const rest: Card[] = [];
  deck.forEach(card => (table.length < 4 && !table.some(t => t.rank === card.rank) ? table : rest).push(card));
  return { table, deck: rest };
};

const turnPhase = (id: PlayerId): GamePhase => (id === 'player' ? GamePhase.PlayerTurn : GamePhase.AITurn);

const newPlayer = (id: PlayerId, name: string, score = 0): Player => ({
  id, name, score,
  hand: [], captured: [],
  potentialAnnouncements: [], claimedAnnouncements: [],
  hasPlayedThisDeal: false,
});

export const initialState: GameState = {
  order: ['player', 'ai'],
  deck: [],
  table: [],
  players: { player: newPlayer('player', ''), ai: newPlayer('ai', '') },
  currentPlayer: 'ai',
  dealer: 'player',
  phase: GamePhase.Dealing,
  lastCapture: null,
  log: [],
  roundScoringLog: [],
  announcementAwards: {},
  lastAnnouncement: null,
  lastMissa: null,
  lastDiscardedCard: null,
  lastBouahed: null,
  chain: null,
  eventSeq: 0,
};

const addLog = (log: LogEntry[], ...entries: LogEntry[]): LogEntry[] => [...entries, ...log].slice(0, LOG_LIMIT);

/** Le joueur suivant peut-il encore reprendre les cartes du Bouahed ou de la Bkhamsa ? (jamais à 2 joueurs) */
const chainIsOpen = (state: GameState): boolean =>
  !!state.chain &&
  state.chain.count < state.order.length &&
  state.players[nextPlayer(state.order, state.chain.holder)].hand.length > 0;

/** Points qu'un adversaire peut encore reprendre : annonce contestable, Bouahed contestable. */
const pendingPoints = (state: GameState, id: PlayerId): number => {
  const canBeOutbid = state.order.some(other => other !== id && !state.players[other].hasPlayedThisDeal);
  const announced = canBeOutbid ? state.announcementAwards[id] ?? 0 : 0;
  const matched = state.chain?.holder === id && chainIsOpen(state) ? state.chain.points : 0;
  return announced + matched;
};

/** Joueur seul en tête, ou null en cas d'égalité. */
export const leaderOf = (state: Pick<GameState, 'order' | 'players'>): Player | null => {
  const [first, second] = state.order.map(id => state.players[id]).sort((a, b) => b.score - a.score);
  return first.score > second.score ? first : null;
};

/** Termine la partie dès que le premier a atteint le score avec des points définitifs. */
const checkGameOver = (state: GameState): GameState => {
  const leader = leaderOf(state);
  return leader && leader.score - pendingPoints(state, leader.id) >= WINNING_SCORE
    ? { ...state, phase: GamePhase.GameOver }
    : state;
};

const isPlayersTurn = (state: GameState, id: PlayerId): boolean =>
  state.currentPlayer === id && state.phase === turnPhase(id);

const announce = (state: GameState, playerId: PlayerId, rank: Rank, count: 2 | 3): GameState => {
  const announcer = state.players[playerId];
  const same = (a: { rank: Rank; count: number }) => a.rank === rank && a.count === count;
  if (
    !isPlayersTurn(state, playerId) ||
    announcer.hasPlayedThisDeal ||
    !announcer.potentialAnnouncements.some(same) ||
    announcer.claimedAnnouncements.some(same)
  ) return state;

  const seq = state.eventSeq + 1;
  const type = count === 3 ? 'Tringa' : 'Ronda';
  const players = {
    ...state.players,
    [playerId]: { ...announcer, claimedAnnouncements: [...announcer.claimedAnnouncements, { rank, count }] },
  };
  const awards = resolveAnnouncements(
    state.order.map(id => ({ playerId: id, announcements: players[id].claimedAnnouncements })),
  );

  // On retire l'attribution précédente, puis on applique la nouvelle.
  state.order.forEach(id => {
    const previous = state.announcementAwards[id] ?? 0;
    const next = awards[id] ?? 0;
    if (previous === next) return;
    players[id] = {
      ...players[id],
      score: players[id].score + next - previous,
      lastScoreAddition: { points: next - previous, timestamp: seq },
    };
  });

  const entries: LogEntry[] = [{ k: 'announce', p: { name: announcer.name, type, points: announcementPoints({ rank, count }) } }];
  // La carte annoncée reste secrète tant qu'un seul joueur a annoncé.
  let revealed: NonNullable<GameState['lastAnnouncement']>['revealed'];
  const claimants = state.order.filter(id => players[id].claimedAnnouncements.length > 0);
  if (claimants.length > 1) {
    revealed = claimants.flatMap(id => players[id].claimedAnnouncements.map(a => ({
      name: players[id].name, type: a.count === 3 ? 'Tringa' as const : 'Ronda' as const, rank: a.rank,
    })));
    entries.unshift(...revealed.map(p => ({ k: 'reveal', p })));
    const holders = state.order.filter(id => awards[id]);
    entries.unshift(holders.length > 1
      ? { k: 'tie', p: { name: holders.map(id => players[id].name).join(', ') } }
      : { k: 'takes', p: { name: players[holders[0]].name, points: awards[holders[0]]! } });
  }

  return checkGameOver({
    ...state,
    players,
    announcementAwards: awards,
    eventSeq: seq,
    lastAnnouncement: { id: seq, type, announcer: announcer.name, revealed },
    log: addLog(state.log, ...entries),
  });
};

const playCard = (state: GameState, playerId: PlayerId, cardId: string, targetId?: string): GameState => {
  const player = state.players[playerId];
  const card = player.hand.find(c => c.id === cardId);
  if (!card || !isPlayersTurn(state, playerId)) return state;

  const target = targetId ? state.table.find(c => c.id === targetId) : undefined;
  const canCapture = state.table.some(c => c.rank === card.rank);
  // Une carte qui trouve sa pareille doit la prendre ; sinon elle est posée.
  if (canCapture ? !target || target.rank !== card.rank : !!targetId) return state;

  const seq = state.eventSeq + 1;
  const canSteal = !target && chainIsOpen(state) && state.chain!.rank === card.rank;
  let chain: MatchChain | null = null;
  let players = state.players;
  let table = state.table;
  let captured: Card[] = [];
  let points = 0;
  let { lastCapture, lastMissa, lastBouahed } = state;
  const entries: LogEntry[] = [];

  if (target) {
    const taken = [target, ...findCaptureSequence(target, table.filter(c => c.id !== target.id))];
    captured = [card, ...taken];
    table = table.filter(c => !taken.some(t => t.id === c.id));
    lastCapture = { playerId, card };
    entries.push({ k: 'capture', p: { name: player.name, ranks: taken.map(c => c.rank) } });

    if (state.lastDiscardedCard?.id === target.id) {
      points += 1;
      chain = { rank: card.rank, count: 2, holder: playerId, cards: captured, points: 1 };
      lastBouahed = { id: seq, announcer: player.name, count: 2 };
      entries.unshift({ k: 'bouahed', p: { name: player.name } });
    }
    if (table.length === 0) {
      points += 1;
      lastMissa = { id: seq, announcer: player.name };
      // Bouahed et Missa d'un seul coup : une seule annonce, B'Zouje, qui vaut les deux points.
      if (points === 2) entries[0] = { k: 'bzouje', p: { name: player.name } };
      else entries.unshift({ k: 'missa', p: { name: player.name } });
    }
  } else if (canSteal) {
    // Bkhamsa ou Baachra : on reprend au précédent ses cartes et ses points.
    const previous = state.chain!;
    const count = (previous.count + 1) as 3 | 4;
    const victim = players[previous.holder];
    points = count === 3 ? 5 : 10;
    captured = [card, ...previous.cards];
    players = {
      ...players,
      [victim.id]: {
        ...victim,
        captured: victim.captured.filter(c => !previous.cards.some(p => p.id === c.id)),
        score: victim.score - previous.points,
        lastScoreAddition: { points: -previous.points, timestamp: seq },
      },
    };
    chain = { rank: card.rank, count, holder: playerId, cards: captured, points };
    lastCapture = { playerId, card };
    lastBouahed = { id: seq, announcer: player.name, count };
    entries.push({ k: count === 3 ? 'bkhamsa' : 'baachra', p: { name: player.name, other: victim.name } });
  } else {
    table = [...table, card];
    entries.push({ k: 'discard', p: { name: player.name, rank: card.rank, suit: card.suit } });
  }

  return checkGameOver({
    ...state,
    table, lastCapture, lastMissa, lastBouahed,
    lastDiscardedCard: target || canSteal ? null : card,
    chain,
    eventSeq: seq,
    players: {
      ...players,
      [playerId]: {
        ...player,
        hand: player.hand.filter(c => c.id !== card.id),
        captured: [...player.captured, ...captured],
        score: player.score + points,
        lastScoreAddition: points > 0 ? { points, timestamp: seq } : player.lastScoreAddition,
        // La première carte jouée ferme les annonces jusqu'à la prochaine donne.
        potentialAnnouncements: [],
        hasPlayedThisDeal: true,
        playedThisDeal: [
          ...(player.playedThisDeal ?? []),
          { rank: card.rank, passed: target || canSteal ? [] : state.table.map(c => c.rank) },
        ],
      },
    },
    phase: GamePhase.TurnTransition,
    log: addLog(state.log, ...entries),
  });
};

const endRound = (state: GameState): GameState => {
  if (state.phase !== GamePhase.RoundOver) return state;

  const seq = state.eventSeq + 1;
  let players = state.players;
  const entries: LogEntry[] = [];

  if (state.lastCapture) {
    const winner = players[state.lastCapture.playerId];
    if (state.table.length > 0) entries.push({ k: 'rest', p: { name: winner.name, n: state.table.length } });
    players = { ...players, [winner.id]: { ...winner, captured: [...winner.captured, ...state.table] } };
  }

  const { updatedPlayers, log } = calculateRoundScores(state.order, players, state.dealer, state.lastCapture, seq);
  const leader = leaderOf({ order: state.order, players: updatedPlayers });
  const isOver = !!leader && leader.score >= WINNING_SCORE;

  return {
    ...state,
    table: [],
    players: updatedPlayers,
    phase: isOver ? GamePhase.GameOver : GamePhase.RoundSummary,
    eventSeq: seq,
    roundScoringLog: log,
    log: addLog(state.log, ...log, ...entries),
  };
};

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_NEW_GAME': {
      const { playerName, aiNames, playerScore = 0 } = action.payload;
      const order = SEATS.slice(0, aiNames.length + 1);
      const players = Object.fromEntries(order.map((id, i) =>
        [id, i === 0 ? newPlayer(id, playerName, playerScore) : newPlayer(id, aiNames[i - 1])]));
      return {
        ...initialState,
        order,
        eventSeq: state.eventSeq, // continue de croître pour ne pas réutiliser un identifiant
        deck: shuffleDeck(createDeck()),
        players,
        log: [{ k: 'newGame', p: { name: playerName } }],
      };
    }

    case 'START_NEW_ROUND': {
      if (state.phase !== GamePhase.RoundSummary) return state;
      const { order } = state;
      const dealer = nextPlayer(order, state.dealer);
      return {
        ...initialState,
        order,
        eventSeq: state.eventSeq,
        deck: shuffleDeck(createDeck()),
        players: Object.fromEntries(order.map(id => [id, newPlayer(id, state.players[id].name, state.players[id].score)])),
        dealer,
        currentPlayer: nextPlayer(order, dealer),
        log: addLog(state.log, { k: 'newRound', p: { name: state.players[dealer].name } }),
      };
    }

    case 'PREPARE_DEAL': {
      if (state.phase !== GamePhase.Dealing) return state;
      const { order } = state;
      const isFirstDeal = state.deck.length === DECK_SIZE;
      const { table, deck } = isFirstDeal && order.length === 3 ? openTable(state.deck) : state;
      const size = cardsPerDeal(order.length, isFirstDeal);
      if (deck.length < size * order.length) return { ...state, phase: GamePhase.RoundOver };
      return {
        ...state,
        table,
        deck: deck.slice(size * order.length),
        dealingCards: Object.fromEntries(order.map((id, i) => [id, deck.slice(size * i, size * (i + 1))])),
        phase: GamePhase.DealingAnimation,
      };
    }

    case 'COMPLETE_DEAL': {
      if (!state.dealingCards) return state;
      const dealt = state.dealingCards;
      const next = nextPlayer(state.order, state.dealer);
      return {
        ...state,
        dealingCards: undefined,
        players: Object.fromEntries(state.order.map(id => [id, {
          ...state.players[id],
          hand: dealt[id],
          potentialAnnouncements: findAnnouncementsInHand(dealt[id]),
          claimedAnnouncements: [],
          hasPlayedThisDeal: false,
          playedThisDeal: [],
        }])),
        announcementAwards: {},
        currentPlayer: next,
        phase: turnPhase(next),
        lastDiscardedCard: null,
        chain: null,
        log: addLog(state.log, { k: 'deal', p: { n: dealt[next].length } }),
      };
    }

    case 'ANNOUNCE':
      return announce(state, action.payload.playerId, action.payload.rank, action.payload.count);

    case 'PLAY_CARD':
      return playCard(state, action.payload.playerId, action.payload.card.id, action.payload.targetCard?.id);

    case 'END_TURN': {
      // Ignoré si la partie est finie ou si personne ne vient de jouer.
      if (state.phase !== GamePhase.TurnTransition) return state;
      if (state.order.every(id => state.players[id].hand.length === 0)) {
        return { ...state, phase: state.deck.length > 0 ? GamePhase.Dealing : GamePhase.RoundOver };
      }
      const next = nextPlayer(state.order, state.currentPlayer);
      return { ...state, currentPlayer: next, phase: turnPhase(next) };
    }

    case 'END_ROUND':
      return endRound(state);

    default:
      return state;
  }
}
