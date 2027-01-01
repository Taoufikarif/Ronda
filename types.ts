
export enum Suit {
  Coins = 'coins',
  Cups = 'cups',
  Swords = 'swords',
  Clubs = 'clubs',
}

export enum Rank {
  Ace = 1,
  Two = 2,
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Jack = 10,
  Knight = 11,
  King = 12,
}

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export interface Announcement {
  rank: Rank;
  count: 2 | 3;
}

/** Places autour de la table, dans le sens horaire : le joueur, puis les IA. */
export type PlayerId = 'player' | 'ai' | 'ai2' | 'ai3';

export interface Player {
  id: PlayerId;
  name: string;
  hand: Card[];
  captured: Card[];
  score: number;
  potentialAnnouncements: Announcement[];
  claimedAnnouncements: Announcement[];
  hasPlayedThisDeal: boolean;
  /** Coups de la donne, visibles de tous ; `passed` : cartes du tapis qu'une pose a laissées. */
  playedThisDeal?: { rank: Rank; passed: Rank[] }[];
  lastScoreAddition?: {
    points: number;
    timestamp: number;
  };
}

export enum GamePhase {
  Dealing,
  DealingAnimation,
  PlayerTurn,
  AITurn,
  TurnTransition, // Une carte vient d'être jouée, en attente de END_TURN
  RoundOver,
  RoundSummary,
  GameOver,
}

export interface Capture {
  playerId: PlayerId;
  card: Card;
}

/**
 * Suite de cartes pareilles : Bouahed (2e carte), Bkhamsa (3e), Baachra (4e).
 * Le joueur suivant peut reprendre les cartes et les points s'il joue le même rang.
 */
export interface MatchChain {
  rank: Rank;
  count: 2 | 3 | 4;
  holder: PlayerId;
  cards: Card[];
  points: number;
}

/** Événement du journal ; le texte vient de i18n.ts (clé log_<k>). */
export interface LogEntry {
  k: string;
  p?: Record<string, string | number | number[]>;
}

export interface GameState {
  deck: Card[];
  table: Card[];
  order: PlayerId[]; // joueurs de la partie, dans le sens horaire
  players: Record<string, Player>;
  currentPlayer: PlayerId;
  dealer: PlayerId;
  phase: GamePhase;
  lastCapture: Capture | null;
  log: LogEntry[]; // du plus récent au plus ancien
  announcementAwards: Partial<Record<PlayerId, number>>; // points d'annonce de la donne
  eventSeq: number;
  roundScoringLog: LogEntry[];
  lastAnnouncement?: {
    id: number;
    type: 'Ronda' | 'Tringa';
    announcer: string;
    /** Cartes annoncées, visibles seulement quand au moins deux joueurs ont annoncé. */
    revealed?: { name: string; type: 'Ronda' | 'Tringa'; rank: Rank }[];
  } | null;
  lastMissa?: {
    id: number;
    announcer: string;
  } | null;
  lastDiscardedCard: Card | null;
  chain?: MatchChain | null;
  lastBouahed?: {
    id: number;
    announcer: string;
    count?: 2 | 3 | 4;
  } | null;
  dealingCards?: Record<string, Card[]>;
  forfeits?: PlayerId[]; // en ligne : joueurs absents à la fin de la manche, ils perdent par abandon
}

export enum Difficulty {
  Easy = 'Easy',
  Medium = 'Medium',
  Hard = 'Hard',
}

// A more comprehensive action type for the reducer
export type GameAction =
  | { type: 'START_NEW_GAME'; payload: { playerName: string; aiNames: string[]; playerScore?: number } }
  | { type: 'START_NEW_ROUND' }
  | { type: 'PREPARE_DEAL' }
  | { type: 'COMPLETE_DEAL' }
  | { type: 'ANNOUNCE'; payload: { playerId: PlayerId; rank: Rank; count: 2 | 3 } }
  | { type: 'PLAY_CARD'; payload: { playerId: PlayerId; card: Card; targetCard?: Card } }
  | { type: 'END_TURN' }
  | { type: 'END_ROUND' };
