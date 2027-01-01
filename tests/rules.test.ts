import { describe, expect, it } from 'vitest';
import { gameReducer, initialState, leaderOf } from '../services/gameReducer';
import { resolveAnnouncements } from '../services/announcements';
import { createDeck } from '../services/gameLogic';
import { chooseCardToPlay } from '../services/aiPlayer';
import { Card, Difficulty, GamePhase, GameState, PlayerId, Rank, Suit } from '../types';

const SUITS = [Suit.Coins, Suit.Cups, Suit.Swords, Suit.Clubs];
const c = (rank: number, suit = 0): Card => ({ id: `${rank}-${SUITS[suit]}`, rank: rank as Rank, suit: SUITS[suit] });

/** Donne ces mains ; l'ordi distribue, donc le joueur commence. */
const deal = (player: Card[], ai: Card[], patch: Partial<GameState> = {}): GameState =>
  gameReducer(
    { ...initialState, dealer: 'ai', phase: GamePhase.DealingAnimation, ...patch, dealingCards: { player, ai } },
    { type: 'COMPLETE_DEAL' },
  );
const announce = (s: GameState, playerId: PlayerId, rank: number, count: 2 | 3) =>
  gameReducer(s, { type: 'ANNOUNCE', payload: { playerId, rank: rank as Rank, count } });
const play = (s: GameState, playerId: PlayerId, card: Card, targetCard?: Card) =>
  gameReducer(s, { type: 'PLAY_CARD', payload: { playerId, card, targetCard } });
const next = (s: GameState) => gameReducer(s, { type: 'END_TURN' });
const scores = (s: GameState) => [s.players.player.score, s.players.ai.score];
const withScores = (s: GameState, player: number, ai: number): GameState => ({
  ...s,
  players: { player: { ...s.players.player, score: player }, ai: { ...s.players.ai, score: ai } },
});

const RONDA5 = [c(5), c(5, 1), c(2), c(3)];
const RONDA12 = [c(12), c(12, 1), c(6), c(7)];
const TRINGA5 = [c(5), c(5, 1), c(5, 2), c(2)];
const NOTHING = [c(1), c(4), c(6), c(7)];

describe('Annonces', () => {
  it('donne les points dès l’annonce', () => {
    expect(scores(announce(deal(RONDA5, NOTHING), 'player', 5, 2))).toEqual([1, 0]);
    expect(scores(announce(deal(TRINGA5, NOTHING), 'player', 5, 3))).toEqual([5, 0]);
  });

  it('ne transforme pas une Tringa annoncée en Ronda supplémentaire', () => {
    let s = announce(deal(TRINGA5, NOTHING), 'player', 5, 3);
    s = next(play(s, 'player', c(5)));
    s = next(play(s, 'ai', c(1)));
    expect(s.players.player.potentialAnnouncements).toEqual([]);
    expect(scores(announce(s, 'player', 5, 2))).toEqual([5, 0]);
  });

  it('perd l’annonce après la première carte jouée, même une autre carte', () => {
    let s = next(play(deal(RONDA5, NOTHING), 'player', c(2)));
    s = next(play(s, 'ai', c(1)));
    expect(s.phase).toBe(GamePhase.PlayerTurn);
    expect(scores(announce(s, 'player', 5, 2))).toEqual([0, 0]);
  });

  it('refuse une annonce répétée, fausse ou hors de son tour', () => {
    const s = announce(deal(RONDA5, RONDA12), 'player', 5, 2);
    expect(announce(s, 'player', 5, 2)).toBe(s);
    expect(announce(s, 'player', 7, 2)).toBe(s);
    expect(announce(s, 'ai', 12, 2)).toBe(s);
  });

  it('Ronda contre Ronda : la plus haute prend la somme', () => {
    let s = next(play(announce(deal(RONDA5, RONDA12), 'player', 5, 2), 'player', c(2)));
    s = announce(s, 'ai', 12, 2);
    expect(scores(s)).toEqual([0, 2]);
    s = next(play(announce(deal(RONDA12, RONDA5), 'player', 12, 2), 'player', c(6)));
    expect(scores(announce(s, 'ai', 5, 2))).toEqual([2, 0]);
  });

  it('Tringa contre Ronda : la Tringa prend 6 points, même avec une carte plus basse', () => {
    let s = next(play(announce(deal(TRINGA5, RONDA12), 'player', 5, 3), 'player', c(2)));
    expect(scores(announce(s, 'ai', 12, 2))).toEqual([6, 0]);
    s = next(play(announce(deal(RONDA12, TRINGA5), 'player', 12, 2), 'player', c(6)));
    expect(scores(announce(s, 'ai', 5, 3))).toEqual([0, 6]);
  });

  it('même Ronda des deux côtés : chacun marque 1 point', () => {
    const s = next(play(announce(deal(RONDA5, [c(5, 2), c(5, 3), c(1), c(4)]), 'player', 5, 2), 'player', c(2)));
    expect(scores(announce(s, 'ai', 5, 2))).toEqual([1, 1]);
  });

  it('garde la carte secrète tant qu’un seul joueur a annoncé', () => {
    let s = announce(deal(RONDA5, RONDA12), 'player', 5, 2);
    expect(s.lastAnnouncement?.revealed).toBeUndefined();
    expect(s.log.some(e => e.p && 'rank' in e.p)).toBe(false);
    s = announce(next(play(s, 'player', c(2))), 'ai', 12, 2);
    expect(s.lastAnnouncement?.revealed?.map(r => r.rank)).toEqual([5, 12]);
  });

  it('permet la même Ronda à la donne suivante', () => {
    const first = announce(deal(RONDA5, NOTHING), 'player', 5, 2);
    const second = deal([c(5, 2), c(5, 3), c(1, 1), c(4, 1)], NOTHING, { players: first.players, eventSeq: first.eventSeq });
    expect(scores(announce(second, 'player', 5, 2))).toEqual([2, 0]);
  });

  it('compare aussi 4 joueurs', () => {
    const ids = ['a', 'b', 'c', 'd'] as unknown as PlayerId[];
    const result = resolveAnnouncements([
      { playerId: ids[0], announcements: [{ rank: Rank.Five, count: 2 }] },
      { playerId: ids[1], announcements: [{ rank: Rank.King, count: 2 }] },
      { playerId: ids[2], announcements: [{ rank: Rank.Two, count: 3 }] },
      { playerId: ids[3], announcements: [] },
    ]);
    expect(result).toEqual({ c: 7 });
  });
});

describe('Fin de partie à 41', () => {
  it('reste terminée après END_TURN', () => {
    let s = withScores(deal([c(2), c(5), c(6), c(7)], NOTHING, { table: [c(2, 1)] }), 40, 0);
    s = play(s, 'player', c(2), c(2, 1)); // Missa
    expect(s.phase).toBe(GamePhase.GameOver);
    expect(next(s).phase).toBe(GamePhase.GameOver);
  });

  it('attend la réponse adverse quand les 41 points viennent d’une annonce', () => {
    let s = announce(withScores(deal(RONDA5, RONDA12), 40, 30), 'player', 5, 2);
    expect(s.players.player.score).toBe(41);
    expect(s.phase).toBe(GamePhase.PlayerTurn);
    s = announce(next(play(s, 'player', c(2))), 'ai', 12, 2);
    expect(scores(s)).toEqual([40, 32]);
    expect(s.phase).toBe(GamePhase.AITurn);
  });

  it('termine la partie si l’adversaire joue sans surenchérir', () => {
    let s = announce(withScores(deal(RONDA5, NOTHING), 40, 0), 'player', 5, 2);
    s = play(next(play(s, 'player', c(2))), 'ai', c(1));
    expect(s.phase).toBe(GamePhase.GameOver);
  });
});

describe('Prises', () => {
  it('prend la carte pareille et la suite, 7 puis 10 compris', () => {
    const s = play(deal([c(6), c(1), c(2), c(3)], NOTHING, { table: [c(6, 1), c(7), c(10), c(12), c(3, 1)] }), 'player', c(6), c(6, 1));
    expect(s.players.player.captured.map(x => x.rank).sort((a, b) => a - b)).toEqual([6, 6, 7, 10]);
    expect(s.table.map(x => x.rank)).toEqual([12, 3]);
  });

  it('Bouahed et Missa ensemble : B\'Zouje, 2 points', () => {
    let s = next(play(deal([c(5), c(1), c(2), c(3)], [c(5, 1), c(6), c(7), c(4)]), 'player', c(5)));
    s = play(s, 'ai', c(5, 1), c(5));
    expect(scores(s)).toEqual([0, 2]);
    // Les deux d'un seul coup : une seule annonce, B'Zouje.
    expect(s.log[0].k).toBe('bzouje');
    expect(s.log.some(e => e.k === 'bouahed' || e.k === 'missa')).toBe(false);
  });

  it('refuse un coup invalide ou un double appui', () => {
    const s = deal([c(5), c(1), c(2), c(3)], NOTHING, { table: [c(5, 1)] });
    expect(play(s, 'player', c(5))).toBe(s); // doit prendre
    expect(play(s, 'player', c(1), c(5, 1))).toBe(s); // cartes différentes
    expect(play(s, 'ai', c(4))).toBe(s); // pas son tour
    const played = next(play(s, 'player', c(1)));
    expect(next(play(played, 'player', c(1)))).toBe(played);
  });
});

describe('Dernière main et comptage', () => {
  const finish = (rank: number, by: PlayerId, dealer: PlayerId) => {
    const deck = createDeck();
    const base: GameState = { ...initialState, dealer, phase: GamePhase.RoundOver, table: deck.slice(36), lastCapture: { playerId: by, card: c(rank) } };
    base.players = {
      player: { ...base.players.player, captured: deck.slice(0, by === 'player' ? 16 : 20) },
      ai: { ...base.players.ai, captured: deck.slice(by === 'player' ? 16 : 20, 36) },
    };
    return base;
  };

  it('applique les bonus du donneur', () => {
    const score = (r: number, by: PlayerId, dealer: PlayerId) => scores(gameReducer(finish(r, by, dealer), { type: 'END_ROUND' }));
    expect(score(12, 'player', 'player')).toEqual([5, 0]);
    expect(score(1, 'player', 'player')).toEqual([0, 5]);
    expect(score(7, 'player', 'player')).toEqual([0, 0]);
    expect(score(7, 'ai', 'player')).toEqual([0, 5]);
  });

  it('ne modifie pas l’état reçu et ne compte pas deux fois', () => {
    const s = finish(7, 'player', 'player');
    const copy = structuredClone(s);
    gameReducer(s, { type: 'END_ROUND' });
    expect(s).toEqual(copy);
  });
});

const autoStep = (s: GameState, level: (id: PlayerId) => Difficulty): GameState => {
  switch (s.phase) {
    case GamePhase.Dealing: return gameReducer(s, { type: 'PREPARE_DEAL' });
    case GamePhase.DealingAnimation: return gameReducer(s, { type: 'COMPLETE_DEAL' });
    case GamePhase.TurnTransition: return next(s);
    case GamePhase.RoundOver: return gameReducer(s, { type: 'END_ROUND' });
    case GamePhase.RoundSummary: return gameReducer(s, { type: 'START_NEW_ROUND' });
    default: {
      const id = s.currentPlayer;
      const me = s.players[id];
      const ann = me.potentialAnnouncements.find(a => !me.claimedAnnouncements.some(b => b.rank === a.rank && b.count === a.count));
      if (ann) return announce(s, id, ann.rank, ann.count);
      const move = chooseCardToPlay(me.hand, s, level(id), id);
      return play(s, id, move.card, move.target);
    }
  }
};
const newGame = (playerCount: number) =>
  gameReducer(initialState, { type: 'START_NEW_GAME', payload: { playerName: 'A', aiNames: ['B', 'C', 'D'].slice(0, playerCount - 1) } });

describe('Parties complètes simulées', () => {
  it.each([2, 3, 4])('termine 400 parties à %i joueurs sans perdre de carte', playerCount => {
    let steals = 0;
    for (let game = 0; game < 400; game++) {
      let s = newGame(playerCount);
      for (let steps = 0; s.phase !== GamePhase.GameOver; steps++) {
        if (steps > 5000) throw new Error('Partie bloquée');
        const before = s;
        s = autoStep(s, () => Difficulty.Easy);
        if (s === before) throw new Error(`Coup refusé en phase ${GamePhase[before.phase]}`);
        if (s.chain && s.chain !== before.chain && s.chain.count > 2) steals++;
        if (s.phase === GamePhase.PlayerTurn || s.phase === GamePhase.AITurn) {
          expect(new Set(s.table.map(x => x.rank)).size).toBe(s.table.length); // jamais deux rangs pareils sur le tapis
        }
        if (before.phase === GamePhase.RoundOver) {
          const cards = s.order.flatMap(id => s.players[id].captured.map(x => x.id));
          expect(cards.length).toBe(40);
          expect(new Set(cards).size).toBe(40);
        }
      }
      expect(leaderOf(s)!.score).toBeGreaterThanOrEqual(41);
    }
    expect(steals > 0).toBe(playerCount > 2);
  }, 60000);
});

describe('À 3 et 4 joueurs', () => {
  /** L'IA de droite distribue : le joueur commence. */
  const dealMany = (hands: Card[][], patch: Partial<GameState> = {}): GameState => {
    const base = newGame(hands.length);
    return gameReducer(
      { ...base, dealer: base.order[hands.length - 1], phase: GamePhase.DealingAnimation, ...patch, dealingCards: Object.fromEntries(base.order.map((id, i) => [id, hands[i]])) },
      { type: 'COMPLETE_DEAL' },
    );
  };
  const all = (s: GameState) => s.order.map(id => s.players[id].score);

  it('distribue les 40 cartes : à 3, tapis de 4 puis 3 par 3 ; à 4, 4 cartes puis 3 par 3', () => {
    const sizes = (playerCount: number) => {
      let s = newGame(playerCount);
      const list: number[] = [];
      let table = 0;
      for (;;) {
        s = gameReducer({ ...s, phase: GamePhase.Dealing }, { type: 'PREPARE_DEAL' });
        if (s.phase === GamePhase.RoundOver) return { list, table, left: s.deck.length };
        if (list.length === 0) table = s.table.length;
        list.push(s.dealingCards!.player.length);
      }
    };
    expect(sizes(2)).toEqual({ list: [4, 4, 4, 4, 4], table: 0, left: 0 });
    expect(sizes(3)).toEqual({ list: [3, 3, 3, 3], table: 4, left: 0 });
    expect(sizes(4)).toEqual({ list: [4, 3, 3], table: 0, left: 0 });
  });

  it('tourne dans le sens horaire', () => {
    let s = dealMany([[c(1), c(2)], [c(3), c(4)], [c(5), c(6)], [c(7), c(10)]]);
    const turns: PlayerId[] = [];
    for (let i = 0; i < 5; i++) { turns.push(s.currentPlayer); s = next(play(s, s.currentPlayer, s.players[s.currentPlayer].hand[0])); }
    expect(turns).toEqual(['player', 'ai', 'ai2', 'ai3', 'player']);
  });

  it('Bouahed, puis Bkhamsa, puis Baachra : le dernier prend tout', () => {
    let s = dealMany([[c(5), c(1)], [c(5, 1), c(2)], [c(5, 2), c(3)], [c(5, 3), c(4)]], { table: [c(12)] });
    s = next(play(s, 'player', c(5)));
    s = next(play(s, 'ai', c(5, 1), c(5)));
    expect(all(s)).toEqual([0, 1, 0, 0]);
    s = next(play(s, 'ai2', c(5, 2)));
    expect(all(s)).toEqual([0, 0, 5, 0]);
    expect(s.players.ai.captured).toEqual([]);
    expect(s.players.ai2.captured).toHaveLength(3);
    s = next(play(s, 'ai3', c(5, 3)));
    expect(all(s)).toEqual([0, 0, 0, 10]);
    expect(s.players.ai3.captured).toHaveLength(4);
    expect(s.table).toEqual([c(12)]);
  });

  it('la suite s’arrête si le joueur suivant joue autre chose', () => {
    let s = dealMany([[c(5), c(1)], [c(5, 1), c(2)], [c(3), c(4)], [c(5, 3), c(6)]], { table: [c(12)] });
    s = next(play(s, 'player', c(5)));
    s = next(play(s, 'ai', c(5, 1), c(5)));
    s = next(play(s, 'ai2', c(3)));
    s = next(play(s, 'ai3', c(5, 3)));
    expect(all(s)).toEqual([0, 1, 0, 0]);
    expect(s.table.map(x => x.rank)).toEqual([12, 3, 5]);
  });

  it('à 41 grâce à un Bouahed, la partie attend le joueur suivant', () => {
    let s = dealMany([[c(5), c(1)], [c(5, 1), c(2)], [c(5, 2), c(3)]], { table: [c(12)] });
    s = { ...s, players: { ...s.players, ai: { ...s.players.ai, score: 40 } } };
    s = next(play(s, 'player', c(5)));
    s = play(s, 'ai', c(5, 1), c(5));
    expect(s.phase).toBe(GamePhase.TurnTransition);
    s = next(s);
    expect(play(s, 'ai2', c(3)).phase).toBe(GamePhase.GameOver);
    expect(all(play(s, 'ai2', c(5, 2)))).toEqual([0, 40, 5]);
  });

  it('annonces : égalité en tête, le troisième ne marque rien ; cartes montrées dès deux annonces', () => {
    let s = dealMany([[c(3), c(3, 1), c(1)], [c(7), c(7, 1), c(2)], [c(7, 2), c(7, 3), c(4)]]);
    s = announce(s, 'player', 3, 2);
    expect(s.lastAnnouncement?.revealed).toBeUndefined();
    s = announce(next(play(s, 'player', c(1))), 'ai', 7, 2);
    expect(all(s)).toEqual([0, 2, 0]);
    expect(s.lastAnnouncement?.revealed).toHaveLength(2);
    s = announce(next(play(s, 'ai', c(2))), 'ai2', 7, 2);
    expect(all(s)).toEqual([0, 1, 1]);
  });

  it('fin de manche : 13 cartes à trois, 10 à quatre, et bonus du donneur', () => {
    const finish = (counts: number[], rank: number, by: number, dealer: number) => {
      const deck = createDeck();
      const base = newGame(counts.length);
      let from = 0;
      return all(gameReducer({
        ...base, phase: GamePhase.RoundOver, dealer: base.order[dealer], table: [],
        lastCapture: { playerId: base.order[by], card: c(rank) },
        players: Object.fromEntries(base.order.map((id, i) => [id, { ...base.players[id], captured: deck.slice(from, (from += counts[i])) }])),
      }, { type: 'END_ROUND' }));
    };
    expect(finish([15, 13, 12], 7, 0, 0)).toEqual([2, 0, 0]);
    expect(finish([13, 13, 14], 7, 1, 0)).toEqual([0, 5, 1]); // un autre que le donneur : lui seul
    expect(finish([10, 10, 10, 10], 1, 0, 0)).toEqual([0, 5, 5, 5]); // le donneur finit avec un As
    expect(finish([14, 8, 8, 10], 12, 0, 0)).toEqual([9, 0, 0, 0]); // le donneur finit avec un Rey
  });
});

describe('IA', () => {
  it('ne regarde ni la main adverse ni le paquet', () => {
    const forbid = (cards: Card[]) => new Proxy(cards, {
      get: (target, key) => {
        if (key === 'length') return target.length;
        throw new Error(`Lecture interdite : ${String(key)}`);
      },
    });
    const s = next(play(announce(deal(RONDA5, RONDA12, { deck: createDeck().slice(0, 32), table: [c(7, 1)] }), 'player', 5, 2), 'player', c(2)));
    const hidden: GameState = {
      ...s,
      deck: forbid(s.deck),
      players: { ...s.players, player: { ...s.players.player, hand: forbid(s.players.player.hand) } },
    };
    Object.values(Difficulty).forEach(level => {
      expect(RONDA12).toContainEqual(chooseCardToPlay(hidden.players.ai.hand, hidden, level).card);
    });
  });

  it('ne triche pas non plus à 4 joueurs', () => {
    let s = newGame(4);
    while (s.phase !== GamePhase.AITurn) s = autoStep(s, () => Difficulty.Easy);
    const id = s.currentPlayer;
    const secret = (cards: Card[]) => new Proxy(cards, {
      get: (target, key) => {
        if (key === 'length') return target.length;
        throw new Error(`Lecture interdite : ${String(key)}`);
      },
    });
    const hidden = {
      ...s, deck: secret(s.deck),
      players: Object.fromEntries(s.order.map(o => [o, o === id ? s.players[o] : { ...s.players[o], hand: secret(s.players[o].hand) }])),
    };
    Object.values(Difficulty).forEach(level => {
      expect(s.players[id].hand).toContainEqual(chooseCardToPlay(s.players[id].hand, hidden, level, id).card);
    });
  });

  it('Difficile : garde un Rey pour la dernière main quand il distribue', () => {
    // Derniers coups : l'adversaire a posé un Rey, l'IA (donneur) peut finir avec son Rey.
    const deck = createDeck();
    const known = deck.filter(x => ![c(12).id, c(12, 1).id, c(3).id, c(6).id].includes(x.id));
    const s: GameState = {
      ...initialState, dealer: 'ai', currentPlayer: 'ai', phase: GamePhase.AITurn, table: [c(3)],
      lastCapture: { playerId: 'player', card: c(4) },
      players: {
        player: { ...initialState.players.player, hand: [c(12, 1)], captured: known },
        ai: { ...initialState.players.ai, hand: [c(12), c(6)] },
      },
    };
    expect(chooseCardToPlay(s.players.ai.hand, s, Difficulty.Hard).card.id).toBe(c(6).id);
  });

  it('les niveaux sont dans le bon ordre', () => {
    const winRate = (strong: Difficulty, weak: Difficulty, games: number) => {
      let wins = 0;
      for (let g = 0; g < games; g++) {
        let s = gameReducer(initialState, { type: 'START_NEW_GAME', payload: { playerName: 'A', aiNames: ['B'] } });
        s = { ...s, dealer: g % 2 ? 'ai' : 'player' };
        while (s.phase !== GamePhase.GameOver) {
          if (s.phase === GamePhase.Dealing) s = gameReducer(s, { type: 'PREPARE_DEAL' });
          else if (s.phase === GamePhase.DealingAnimation) s = gameReducer(s, { type: 'COMPLETE_DEAL' });
          else if (s.phase === GamePhase.TurnTransition) s = next(s);
          else if (s.phase === GamePhase.RoundOver) s = gameReducer(s, { type: 'END_ROUND' });
          else if (s.phase === GamePhase.RoundSummary) s = gameReducer(s, { type: 'START_NEW_ROUND' });
          else {
            const id = s.currentPlayer;
            const move = chooseCardToPlay(s.players[id].hand, s, id === 'ai' ? strong : weak, id);
            s = play(s, id, move.card, move.target);
          }
        }
        if (s.players.ai.score > s.players.player.score) wins++;
      }
      return wins / games;
    };
    expect(winRate(Difficulty.Medium, Difficulty.Easy, 200)).toBeGreaterThan(0.65);
    expect(winRate(Difficulty.Hard, Difficulty.Easy, 30)).toBeGreaterThan(0.65);
  }, 60000);
});
