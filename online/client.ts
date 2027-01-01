import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';
import type { Intent, OnlineErrorCode, TableView } from './table';
import type { OnlineRequest } from './handler';

// Liaison entre le téléphone et le serveur.

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { storageKey: 'ronda_guest' } });

export type ClientErrorCode = OnlineErrorCode | 'not_signed_in' | 'server' | 'network';
export class ClientError extends Error {
  constructor(public code: ClientErrorCode) { super(code); }
}

let signingIn: Promise<string> | null = null;
/** Identité d'invité, créée une seule fois puis gardée sur l'appareil. */
const guestId = (): Promise<string> => {
  signingIn ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session.user.id;
    const { data: created, error } = await supabase.auth.signInAnonymously();
    if (error || !created.user) throw new ClientError('network');
    return created.user.id;
  })().catch(e => { signingIn = null; throw e; });
  return signingIn;
};

const request = async (body: OnlineRequest): Promise<TableView | null> => {
  await guestId();
  const { data, error } = await supabase.functions.invoke('ronda', { body });
  if (!error) return data.view as TableView | null;
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    const details = await response.json().catch(() => null);
    throw new ClientError(details?.error ?? 'server');
  }
  throw new ClientError('network');
};

const seated = (view: TableView | null): TableView => {
  if (!view) throw new ClientError('not_seated');
  return view;
};

export const api = {
  create: async (size: number, name: string) => seated(await request({ action: 'create', size, name })),
  join: async (code: string, name: string) => seated(await request({ action: 'join', code, name })),
  view: async (id: string) => seated(await request({ action: 'view', id })),
  act: (id: string, intent: Intent) => request({ action: 'act', id, intent }),

  /** Dernière vue enregistrée, lue directement dans la base (plus léger que la fonction). */
  latest: async (id: string): Promise<TableView | null> => {
    const user = await guestId();
    const { data, error } = await supabase.from('ronda_views').select('view').eq('table_id', id).eq('user_id', user).maybeSingle();
    if (error) throw new ClientError('network');
    return (data?.view as TableView) ?? null;
  },

  /** Reçoit chaque changement de la table en direct. Renvoie la fonction qui arrête l'écoute. */
  listen: (id: string, onView: (view: TableView) => void, onStatus: (connected: boolean) => void): (() => void) => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopped = false;
    guestId().then(user => {
      if (stopped) return;
      channel = supabase
        .channel(`table-${id}-${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ronda_views', filter: `user_id=eq.${user}` }, payload => {
          const row = payload.new as { table_id?: string; view?: TableView };
          if (row.table_id === id && row.view) onView(row.view);
        })
        .subscribe(status => onStatus(status === 'SUBSCRIBED'));
    }).catch(() => onStatus(false));
    return () => { stopped = true; if (channel) supabase.removeChannel(channel); };
  },
};
