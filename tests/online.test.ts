import { describe, expect, it } from 'vitest';
import { applyIntent, BOT_MS, createTable, Intent, joinTable, OnlineError, OnlineTable, SUMMARY_MS, TURN_MS, viewFor } from '../online/table';
import { handleRequest, TableStore } from '../online/handler';
import { leaderOf, SEATS } from '../services/gameReducer';
import { GamePhase } from '../types';

const lobby = (size: number, humans: number): OnlineTable => {
  let t = createTable('t', 'R7K4', size, 'u0', 'Joueur 0');
  for (let i = 1; i < humans; i++) t = joinTable(t, `u${i}`, `Joueur ${i}`);
  return t;
};
const start = (size: number, humans: number) => applyIntent(lobby(size, humans), 'u0', { type: 'start', botName: 'IA' }, 0);
const code = (f: () => unknown) => { try { f(); return 'ok'; } catch (e) { return (e as OnlineError).code; } };

/** Coup légal, choisi seulement avec ce que montre la vue du joueur. */
const legalIntent = (t: OnlineTable, userId: string): Intent | null => {
  const { state } = viewFor(t, userId, 0);
  if (state!.phase === GamePhase.RoundSummary) return { type: 'ready' };
  if (state!.phase !== GamePhase.PlayerTurn) return null;
  const me = state!.players.player;
  const a = me.potentialAnnouncements.find(x => !me.claimedAnnouncements.some(y => y.rank === x.rank && y.count === x.count));
  if (a) return { type: 'announce', ...a };
  const card = me.hand[Math.floor(Math.random() * me.hand.length)];
  return { type: 'play', cardId: card.id, targetId: state!.table.find(c => c.rank === card.rank)?.id };
};

/** Cherche dans tout le message envoyé une carte que ce joueur ne doit pas connaître. */
const expectNoLeak = (t: OnlineTable, userId: string) => {
  const s = t.state!;
  const mine = t.seats.findIndex(x => x.userId === userId);
  const secret = [...s.deck, ...s.order.filter((_, i) => i !== mine).flatMap(id => s.players[id].hand)].map(c => c.id);
  const sent = JSON.stringify(viewFor(t, userId, 0));
  secret.forEach(id => { if (sent.includes(`"${id}"`)) throw new Error(`Carte secrète envoyée : ${id}`); });
  const claimants = s.order.filter(id => s.players[id].claimedAnnouncements.length > 0);
  if (claimants.length === 1 && s.order.indexOf(claimants[0]) !== mine) {
    const seen = Object.values(viewFor(t, userId, 0).state!.players).flatMap(p => (p.id === 'player' ? [] : p.claimedAnnouncements));
    seen.forEach(a => expect(a.rank).toBe(0));
  }
};

describe('Salon', () => {
  it('remplit les places et refuse un joueur de trop', () => {
    const t = lobby(2, 2);
    expect(t.seats.map(s => s.name)).toEqual(['Joueur 0', 'Joueur 1']);
    expect(code(() => joinTable(t, 'u9', 'X'))).toBe('full');
    expect(joinTable(t, 'u1', 'X')).toBe(t); // déjà assis
  });

  it('refuse deux joueurs avec le même nom', () => {
    const t = createTable('t', 'ABCD', 3, 'u0', 'Samir');
    expect(code(() => joinTable(t, 'u1', ' samir '))).toBe('name_taken');
    expect(joinTable(t, 'u1', 'Sami').seats[1].name).toBe('Sami');
  });

  it('seul le créateur commence ; on ne rejoint plus une partie lancée', () => {
    expect(code(() => applyIntent(lobby(3, 2), 'u1', { type: 'start', botName: 'IA' }, 0))).toBe('not_host');
    expect(code(() => joinTable(start(3, 2), 'u5', 'X'))).toBe('already_started');
    expect(start(3, 2).seats[2]).toMatchObject({ userId: null, name: 'IA 1' });
  });
  it('si le créateur part, un autre joueur prend sa place', () => {
    expect(applyIntent(lobby(3, 2), 'u0', { type: 'leave' }, 0).hostId).toBe('u1');
  });
});

describe('Arbitrage', () => {
  it('chacun se voit en bas, les autres dans le sens horaire', () => {
    const t = start(4, 4);
    expect(viewFor(t, 'u2', 0).seats.map(s => s.name)).toEqual(['Joueur 2', 'Joueur 3', 'Joueur 0', 'Joueur 1']);
    const turns = [0, 1, 2, 3].filter(i => viewFor(t, `u${i}`, 0).state!.phase === GamePhase.PlayerTurn);
    expect(turns).toHaveLength(1);
  });
  it('refuse un coup hors tour, une carte inventée et un inconnu', () => {
    const t = start(2, 2);
    const active = viewFor(t, 'u0', 0).state!.phase === GamePhase.PlayerTurn ? 'u0' : 'u1';
    const other = active === 'u0' ? 'u1' : 'u0';
    const card = viewFor(t, other, 0).state!.players.player.hand[0];
    expect(code(() => applyIntent(t, other, { type: 'play', cardId: card.id }, 0))).toBe('illegal');
    expect(code(() => applyIntent(t, active, { type: 'play', cardId: card.id }, 0))).toBe('illegal');
    expect(code(() => applyIntent(t, 'intrus', { type: 'tick' }, 0))).toBe('not_seated');
    expect(code(() => viewFor(t, 'intrus', 0))).toBe('not_seated');
  });
  it('temps écoulé : l’IA joue, puis le joueur peut revenir', () => {
    let t = start(2, 2);
    const active = t.seats[t.state!.order.indexOf(t.state!.currentPlayer)].userId!;
    expect(t.deadline!).toBeGreaterThanOrEqual(TURN_MS);
    expect(applyIntent(t, 'u0', { type: 'tick' }, t.deadline! - 1)).toBe(t);
    const late = t.deadline!;
    t = applyIntent(t, 'u0', { type: 'tick' }, late);
    expect(t.seats.find(s => s.userId === active)!.away).toBe(true);
    expect(t.state!.eventSeq).toBeGreaterThan(0);
    t = applyIntent(t, active, { type: 'back' }, late + 10);
    expect(t.seats.find(s => s.userId === active)!.away).toBe(false);
  });
  /** Joue jusqu'à la fin de la manche ; `gone` ne joue jamais, c'est l'IA qui le remplace. */
  const playRound = (t: OnlineTable, gone: string): OnlineTable => {
    let now = 0;
    while (t.status === 'playing' && t.state!.phase !== GamePhase.RoundSummary) {
      const u = t.seats.map(s => s.userId!).find(x => x && x !== gone && legalIntent(t, x));
      now = u ? now + 100 : Math.max(now, t.deadline!);
      t = applyIntent(t, u ?? t.seats.find(s => s.userId && s.userId !== gone)!.userId!, u ? legalIntent(t, u)! : { type: 'tick' }, now);
    }
    return t;
  };

  it('un joueur qui quitte est remplacé par une IA rapide, et peut revenir pendant la manche', () => {
    let t = start(2, 2);
    const active = t.seats[t.state!.order.indexOf(t.state!.currentPlayer)].userId!;
    const other = active === 'u0' ? 'u1' : 'u0';
    t = applyIntent(t, active, { type: 'leave' }, 100);
    expect(t.deadline).toBe(100 + BOT_MS);
    expect(t.hostId).toBe(other);
    expect(viewFor(t, other, 0).seats[1]).toMatchObject({ away: true, left: true });
    expect(applyIntent(t, other, { type: 'tick' }, t.deadline!).state!.eventSeq).toBeGreaterThan(0);
    expect(applyIntent(t, other, { type: 'leave' }, 200).status).toBe('finished');
    const back = joinTable(t, active, 'X', 300);
    expect(back.seats.find(s => s.userId === active)).toMatchObject({ away: false, left: false });
    expect(back.deadline).toBe(300 + TURN_MS);
  });
  it('parti à la fin de la manche : la partie s’arrête, il perd par abandon quel que soit le score', () => {
    for (const size of [2, 3, 4]) for (let g = 0; g < 15; g++) {
      const t = playRound(applyIntent(start(size, 2), 'u1', { type: 'leave' }, 0), 'u1');
      expect(t.status).toBe('finished');
      expect(t.state!.forfeits).toEqual(['ai']);
      expect(viewFor(t, 'u0', 0).state!.forfeits).toEqual([SEATS[1]]);
      expect(viewFor(t, 'u1', 0).state!.forfeits).toEqual(['player']);
      const again = applyIntent(t, 'u0', { type: 'start', botName: 'IA' }, 0);
      expect(again.state!.forfeits ?? []).toEqual([]);
      expect(again.seats[1]).toMatchObject({ userId: null, away: false });
    }
  });
  it('absent à la fin de la manche : il a encore le délai pour revenir', () => {
    let t = start(2, 2);
    do t = playRound(start(2, 2), 'u1'); while (t.status === 'finished');
    expect(t.seats[1].away).toBe(true);
    const ready = applyIntent(t, 'u0', { type: 'ready' }, t.deadline! - 50);
    expect(ready.state!.phase).toBe(GamePhase.RoundSummary);
    const stopped = applyIntent(ready, 'u0', { type: 'tick' }, ready.deadline!);
    expect(stopped).toMatchObject({ status: 'finished', hostId: 'u0' });
    expect(stopped.state!.forfeits).toEqual(['ai']);
    const back = applyIntent(ready, 'u1', { type: 'back' }, ready.deadline! - 10);
    expect(applyIntent(back, 'u1', { type: 'ready' }, ready.deadline! - 5).state!.phase).not.toBe(GamePhase.RoundSummary);
  });
});

describe('Parties en ligne simulées', () => {
  it.each([[2, 2], [3, 3], [4, 4], [4, 2]])('%i places, %i humains : 40 parties sans fuite ni blocage', (size, humans) => {
    for (let g = 0; g < 40; g++) {
      let now = 0;
      let t = applyIntent(lobby(size, humans), 'u0', { type: 'start', botName: 'IA' }, now);
      for (let step = 0; t.status === 'playing'; step++) {
        if (step > 5000) throw new Error('Partie bloquée');
        const users = t.seats.flatMap(s => s.userId ?? []);
        users.forEach(u => expectNoLeak(t, u));
        const before = t.version;
        const user = users.find(u => { const i = legalIntent(t, u); return i && !(i.type === 'ready' && t.ready.includes(u)); });
        if (user && Math.random() > 0.05) { now += 1000; t = applyIntent(t, user, legalIntent(t, user)!, now); }
        else { now = Math.max(now, t.deadline!); t = applyIntent(t, users[0], { type: 'tick' }, now); }
        expect(t.version).toBeGreaterThan(before);
      }
      if (!t.state!.forfeits!.length) expect(leaderOf(t.state!)!.score).toBeGreaterThanOrEqual(41);
      expect(applyIntent(t, t.hostId, { type: 'start', botName: 'IA' }, now).status).toBe('playing'); // revanche
    }
  }, 60000);
  it('la manche suivante démarre seule après le délai', () => {
    let now = 0;
    let t = start(2, 2);
    while (t.state!.phase !== GamePhase.RoundSummary) {
      const u = ['u0', 'u1'].find(x => legalIntent(t, x))!;
      t = applyIntent(t, u, legalIntent(t, u)!, now);
      if (t.status !== 'playing') { t = start(2, 2); now = 0; }
    }
    expect(applyIntent(t, 'u0', { type: 'tick' }, now + SUMMARY_MS).state!.phase).not.toBe(GamePhase.RoundSummary);
  });
});

describe('Demandes des téléphones', () => {
  const memory = () => {
    const tables = new Map<string, OnlineTable>();
    const store: TableStore = {
      create: async t => { if ([...tables.values()].some(x => x.code === t.code)) return false; tables.set(t.id, t); return true; },
      byId: async id => tables.get(id) ?? null,
      byCode: async c => [...tables.values()].find(t => t.code === c) ?? null,
      save: async (t, expected) => { if (tables.get(t.id)?.version !== expected) return false; tables.set(t.id, t); return true; },
    };
    return store;
  };
  it('crée, rejoint avec un code tapé en minuscules, même en même temps', async () => {
    const store = memory();
    const made = (await handleRequest({ action: 'create', size: 4, name: ' <b>Taoufik ' }, 'a', store))!;
    expect(made.seats[0].name).toBe('bTaoufik');
    const typed = ` ${made.code.toLowerCase().slice(0, 2)}-${made.code.toLowerCase().slice(2)}`;
    await Promise.all(['b', 'c', 'd'].map(u => handleRequest({ action: 'join', code: typed, name: u }, u, store)));
    expect((await handleRequest({ action: 'view', id: made.id }, 'a', store))!.seats.every(s => s.kind === 'human')).toBe(true);
    expect(await handleRequest({ action: 'view', id: made.id }, 'z', store)).toBeNull(); // un inconnu ne voit rien
    await expect(handleRequest({ action: 'join', code: '????', name: 'x' }, 'x', store)).rejects.toMatchObject({ code: 'not_found' });
    await expect(handleRequest({ action: 'nimporte' } as never, 'x', store)).rejects.toMatchObject({ code: 'bad_request' });
  });
});
