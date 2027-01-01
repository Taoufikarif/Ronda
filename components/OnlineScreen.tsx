import React, { useEffect, useRef, useState } from 'react';
import { api, ClientError, ClientErrorCode } from '../online/client';
import { useOnlineTable } from '../online/useOnlineTable';
import type { TableView } from '../online/table';
import { loadPlayerCount, loadPreference, savePreference } from '../services/storage';
import { Difficulty } from '../types';
import { TextKey, useText } from '../i18n';
import { starPoints } from '../patterns';
import GameBoard from './GameBoard';
import Modal from './Modal';

interface OnlineScreenProps {
  invitedCode: string | null;
  onExit: () => void;
  onOpenSettings: () => void;
}

const KNOWN_ERRORS: ClientErrorCode[] = ['not_found', 'full', 'name_taken', 'already_started', 'not_seated', 'busy', 'network'];
const errorKey = (e: unknown): TextKey => {
  const code = e instanceof ClientError ? e.code : 'network';
  return `err_${KNOWN_ERRORS.includes(code) ? code : 'server'}` as TextKey;
};
const clearInvite = () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); };
const field = 'mt-1 w-full rounded-xl border-2 border-[var(--color-accent-translucent)] bg-black/25 px-3 text-lg h-12';

const OnlineScreen: React.FC<OnlineScreenProps> = ({ invitedCode, onExit, onOpenSettings }) => {
  const { t } = useText();
  const [view, setView] = useState<TableView | null>(null);
  const [resuming, setResuming] = useState(() => !invitedCode && !!loadPreference('onlineTable'));
  const [name, setName] = useState(() => loadPreference('playerName') ?? '');
  const nameField = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState(loadPlayerCount);
  const [code, setCode] = useState(invitedCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TextKey | null>(null);

  // L'app a été fermée pendant une partie : on retrouve sa place.
  useEffect(() => {
    if (!resuming) return;
    let active = true;
    api.view(loadPreference('onlineTable')!)
      .then(found => {
        if (!active) return;
        // Si la partie s'est arrêtée par abandon, on montre le résultat une fois.
        if (found.status === 'finished' && !found.state?.forfeits?.includes('player')) savePreference('onlineTable', '');
        else setView(found);
      })
      .catch(e => {
        if (!active) return;
        if (e instanceof ClientError && (e.code === 'not_found' || e.code === 'not_seated')) savePreference('onlineTable', '');
        else setError(errorKey(e));
      })
      .finally(() => active && setResuming(false));
    return () => { active = false; };
  }, [resuming]);

  const open = async (request: (name: string) => Promise<TableView>) => {
    if (busy) return;
    const clean = name.trim();
    // « Moi » ne dit rien aux autres joueurs : chacun doit donner son nom.
    if (!clean || /^(moi|me|أنا)$/i.test(clean)) {
      setError('err_no_name');
      nameField.current?.focus();
      return;
    }
    savePreference('playerName', clean);
    setBusy(true);
    setError(null);
    try {
      const joined = await request(clean);
      savePreference('onlineTable', joined.id);
      clearInvite();
      setView(joined);
    } catch (e) {
      setError(errorKey(e));
      if (e instanceof ClientError && e.code === 'name_taken') nameField.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const close = (reason: ClientErrorCode | null) => {
    savePreference('onlineTable', '');
    setView(null);
    setCode('');
    if (reason) setError(errorKey(new ClientError(reason)));
    else onExit();
  };

  if (view) return <OnlineTableScreen key={view.id} first={view} onClose={close} onOpenSettings={onOpenSettings} />;
  if (resuming) return <div className="shade grid h-full w-full place-items-center"><p className="panel rounded-full px-5 py-2 font-bold">{t('connecting')}</p></div>;

  return (
    <div className="shade h-full w-full">
      <Modal title={t('online')} onClose={() => { clearInvite(); onExit(); }}>
        <label className="block font-bold">{t('yourName')}
          <input id="onlineName" ref={nameField} placeholder={t('namePlaceholder')} value={name} onChange={e => setName(e.target.value)} className={field} maxLength={14} autoComplete="off" />
        </label>
        {error && <p role="alert" className="mt-4 rounded-xl bg-[#7E1626] px-4 py-2 font-bold text-white">{t(error)}</p>}

        {!invitedCode && (
          <section className="mt-5 rounded-2xl bg-black/20 p-4">
            <h3 className="display mb-2 text-xl text-[var(--color-accent)]">{t('createTable')}</h3>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('playerCount')}>
              {[2, 3, 4].map(n => (
                <button key={n} type="button" data-size={n} aria-pressed={n === size} onClick={() => { setSize(n); savePreference('playerCount', String(n)); }} className="choice display !text-2xl" style={{ minHeight: 48 }}>{n}</button>
              ))}
            </div>
            <button type="button" data-create disabled={busy} onClick={() => open(clean => api.create(size, clean))} className="btn btn-main mt-3 w-full disabled:opacity-60">{t(busy ? 'reconnecting' : 'createTable')}</button>
          </section>
        )}

        <form className="mt-4 rounded-2xl bg-black/20 p-4" onSubmit={e => { e.preventDefault(); open(clean => api.join(code, clean)); }}>
          <h3 className="display mb-2 text-xl text-[var(--color-accent)]">{t('joinTable')}</h3>
          <label className="block font-bold">{t('tableCode')}
            <input
              id="tableCode" dir="ltr" value={code} maxLength={4} placeholder="R7K4"
              onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              className={`${field} display text-center !text-2xl uppercase tracking-[.3em]`}
              autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            />
          </label>
          <button type="submit" disabled={busy || code.length !== 4} className={`btn mt-3 w-full disabled:opacity-60 ${invitedCode ? 'btn-main' : 'btn-soft'}`}>{t(busy ? 'reconnecting' : 'join')}</button>
        </form>
      </Modal>
    </div>
  );
};

const OnlineTableScreen: React.FC<{ first: TableView; onClose: (reason: ClientErrorCode | null) => void; onOpenSettings: () => void }> = ({ first, onClose, onOpenSettings }) => {
  const link = useOnlineTable(first, onClose);
  const leave = () => {
    link.send({ type: 'leave' }).catch(() => {});
    onClose(null);
  };
  if (!link.latest.state) return <WaitingRoom view={link.latest} onStart={botName => link.send({ type: 'start', botName })} onLeave={leave} />;
  return <GameBoard online={link} playerName="" aiNames={NO_NAMES} difficulty={Difficulty.Medium} onOpenSettings={onOpenSettings} onBackToMenu={leave} />;
};
const NO_NAMES: string[] = [];

const WaitingRoom: React.FC<{ view: TableView; onStart: (botName: string) => Promise<void>; onLeave: () => void }> = ({ view, onStart, onLeave }) => {
  const { t, dir } = useText();
  const [notice, setNotice] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const free = view.seats.filter(s => s.kind === 'free').length;
  const link = `${location.origin}${location.pathname}#${view.code}`;

  const invite = async () => {
    const text = t('inviteText', { code: view.code });
    try {
      if (navigator.share) await navigator.share({ title: 'Ronda', text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); setNotice(t('copied')); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNotice(link);
    }
  };
  const start = () => {
    setStarting(true);
    onStart(t('botName')).catch(e => setNotice(t(errorKey(e)))).finally(() => setStarting(false));
  };

  return (
    <div className="shade grid h-full w-full place-items-center overflow-y-auto p-4">
      <div dir={dir} className="panel rise w-full max-w-md rounded-2xl p-5 text-center">
        <h2 className="display text-2xl text-[var(--color-accent)]">{t('waitingRoom')}</h2>
        <p className="mt-3">{t('shareCode')}</p>
        <div dir="ltr" data-code={view.code} className="display my-1 text-6xl tracking-[.18em] text-[var(--color-accent)]" style={{ paddingLeft: '.18em' }}>{view.code}</div>
        <button onClick={invite} className="btn btn-soft mt-2 w-full">{t('invite')}</button>
        {notice && <p role="status" className="mt-2 break-all text-sm font-bold" style={{ userSelect: 'text' }}>{notice}</p>}

        <ul className="my-5 space-y-2 text-start">
          {view.seats.map((seat, i) => (
            <li key={i} data-lobby-seat={seat.kind} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${seat.kind === 'free' ? 'border-2 border-dashed border-[var(--color-accent-translucent)]' : 'bg-black/25'}`}>
              <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true"><polygon points={starPoints(20, 20, 20)} fill={seat.kind === 'free' ? 'rgba(0,0,0,.3)' : 'var(--color-secondary-accent)'} /></svg>
              <span className="min-w-0 flex-1 truncate font-bold">{seat.kind === 'free' ? t('freeSeat') : seat.name}</span>
              {i === 0 && <span className="text-sm text-[var(--color-text-secondary)]">{t('you')}</span>}
            </li>
          ))}
        </ul>

        {view.isHost
          ? <button data-start onClick={start} disabled={starting} className="btn btn-main w-full text-lg disabled:opacity-60">{free ? t('startWithBots', { n: free }) : t('start')}</button>
          : <p className="py-2 font-bold">{t('waitingHost')}</p>}
        <button onClick={onLeave} className="btn mt-2 w-full underline">{t('leaveTable')}</button>
      </div>
    </div>
  );
};

export default OnlineScreen;
