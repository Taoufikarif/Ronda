import { applyIntent, createTable, Intent, joinTable, newCode, OnlineError, OnlineTable, TableView, viewFor } from './table';

// Reçoit les demandes des téléphones, indépendamment de la base de données utilisée.

export interface TableStore {
  /** Renvoie false si le code est déjà pris. */
  create(table: OnlineTable, views: Record<string, TableView>): Promise<boolean>;
  byId(id: string): Promise<OnlineTable | null>;
  byCode(code: string): Promise<OnlineTable | null>;
  /** N'enregistre que si personne n'a modifié la table entre-temps ; sinon renvoie false. */
  save(table: OnlineTable, expectedVersion: number, views: Record<string, TableView>): Promise<boolean>;
}

export type OnlineRequest =
  | { action: 'create'; size: number; name: string }
  | { action: 'join'; code: string; name: string }
  | { action: 'view'; id: string }
  | { action: 'act'; id: string; intent: Intent };

const viewsOf = (table: OnlineTable, now: number): Record<string, TableView> =>
  Object.fromEntries(table.seats.flatMap(s => (s.userId ? [[s.userId, viewFor(table, s.userId, now)]] : [])));

const RETRIES = 4;

export const handleRequest = async (
  request: OnlineRequest, userId: string, store: TableStore, now: () => number = Date.now,
): Promise<TableView | null> => {
  const change = async (load: () => Promise<OnlineTable | null>, update: (table: OnlineTable) => OnlineTable): Promise<TableView | null> => {
    for (let i = 0; i < RETRIES; i++) {
      const table = await load();
      if (!table) throw new OnlineError('not_found');
      const next = update(table);
      if (next === table || (await store.save(next, table.version, viewsOf(next, now())))) {
        return next.seats.some(s => s.userId === userId) ? viewFor(next, userId, now()) : null;
      }
    }
    throw new OnlineError('busy');
  };

  switch (request?.action) {
    case 'create':
      for (let i = 0; i < 10; i++) {
        const table = createTable(crypto.randomUUID(), newCode(), request.size, userId, request.name);
        if (await store.create(table, viewsOf(table, now()))) return viewFor(table, userId, now());
      }
      throw new OnlineError('busy');
    case 'join': {
      const code = String(request.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return change(() => store.byCode(code), table => joinTable(table, userId, request.name, now()));
    }
    case 'view':
      return change(() => store.byId(String(request.id)), table => table);
    case 'act':
      if (!request.intent || typeof request.intent !== 'object') throw new OnlineError('bad_request');
      return change(() => store.byId(String(request.id)), table => applyIntent(table, userId, request.intent, now()));
    default:
      throw new OnlineError('bad_request');
  }
};
