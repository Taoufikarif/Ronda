import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ClientError, ClientErrorCode } from './client';
import type { Intent, TableView } from './table';

const POLL_MS = 4_000;
const SILENCE_MS = 9_000;

export interface OnlineLink {
  latest: TableView;
  /** Vues pas encore affichées, dans l'ordre ; le plateau les joue une par une. */
  queue: React.RefObject<TableView[]>;
  received: number;
  connected: boolean;
  /** Heure du serveur, pour que tous les comptes à rebours soient les mêmes. */
  serverNow: () => number;
  send: (intent: Intent) => Promise<void>;
  /** Redemande la table au serveur et l'affiche sans animation. */
  resync: () => Promise<void>;
}

export const useOnlineTable = (first: TableView, onGone: (reason: ClientErrorCode | null) => void): OnlineLink => {
  const { id } = first;
  const [latest, setLatest] = useState(first);
  const [received, setReceived] = useState(0);
  const [connected, setConnected] = useState(false);
  const queue = useRef<TableView[]>(first.state ? [first] : []);
  const version = useRef(first.version);
  const offset = useRef(first.now - Date.now());
  const heardAt = useRef(Date.now());
  const gone = useRef(onGone);
  gone.current = onGone;

  const push = useCallback((view: TableView, fromServer: boolean) => {
    heardAt.current = Date.now();
    if (fromServer) offset.current = view.now - Date.now();
    if (view.version <= version.current) return;
    version.current = view.version;
    if (view.state) queue.current.push(view);
    setLatest(view);
    setReceived(n => n + 1);
  }, []);

  const resync = useCallback(async () => {
    try {
      const view = await api.view(id);
      offset.current = view.now - Date.now();
      heardAt.current = Date.now();
      version.current = view.version;
      queue.current = view.state ? [{ ...view, step: null }] : [];
      setLatest(view);
      setReceived(n => n + 1);
    } catch (e) {
      const code = e instanceof ClientError ? e.code : 'network';
      if (code === 'not_found' || code === 'not_seated') gone.current(code);
    }
  }, [id]);

  const send = useCallback(async (intent: Intent) => {
    const view = await api.act(id, intent);
    if (view) push(view, true);
    else if (intent.type === 'leave') gone.current(null);
  }, [id, push]);

  useEffect(() => api.listen(id, view => push(view, false), setConnected), [id, push]);

  // Filet de sécurité si le direct est coupé : on relit la table de temps en temps.
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      if (connected && Date.now() - heardAt.current < SILENCE_MS) return;
      api.latest(id).then(view => { if (view) push(view, false); }).catch(() => {});
    };
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, [id, connected, push]);

  // Retour dans l'app : on se remet à jour et on reprend sa place.
  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) return;
      resync();
      api.act(id, { type: 'back' }).then(view => { if (view) push(view, true); }).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [id, push, resync]);

  // Temps écoulé : on le signale au serveur. Chacun attend un peu plus que le précédent pour éviter les doublons.
  useEffect(() => {
    if (!latest.deadline) return;
    const rank = latest.isHost ? 0 : latest.seats.slice(1).filter(s => s.kind === 'human').length;
    let timer: number;
    const plan = (delay: number) => {
      timer = window.setTimeout(() => {
        api.act(id, { type: 'tick' }).then(view => { if (view) push(view, true); }).catch(() => {});
        plan(3_000);
      }, Math.max(0, delay));
    };
    plan(latest.deadline - (Date.now() + offset.current) + 120 + rank * 900);
    return () => clearTimeout(timer);
  }, [id, latest, push]);

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  return { latest, queue, received, connected, serverNow, send, resync };
};
