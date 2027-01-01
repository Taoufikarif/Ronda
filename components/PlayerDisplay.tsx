import React, { useEffect, useRef, useState } from 'react';
import { Player } from '../types';
import { WINNING_SCORE } from '../constants';
import { useText } from '../i18n';
import { starPoints } from '../patterns';
import Card from './Card';
import TurnClock, { Clock } from './TurnClock';

interface PlayerDisplayProps {
  player: Player;
  isCurrentPlayer: boolean;
  isDealer: boolean;
  isAway?: boolean; // en ligne : absent, l'IA joue à sa place
  clock?: Clock | null; // en ligne : temps restant, seulement pour le joueur dont c'est le tour
  note?: string; // « À toi de jouer »
}

/** Points gagnés ou perdus, affichés un instant à côté du score. */
const useScoreFlash = (addition: Player['lastScoreAddition']): number | null => {
  const [shown, setShown] = useState<number | null>(null);
  const lastSeen = useRef<number | null>(addition?.timestamp ?? null);
  useEffect(() => {
    if (!addition || addition.timestamp === lastSeen.current) return;
    lastSeen.current = addition.timestamp;
    setShown(addition.points);
    const timer = setTimeout(() => setShown(null), 1500);
    return () => clearTimeout(timer);
  }, [addition]);
  return shown;
};

const ScoreFlash: React.FC<{ player: Player; className: string }> = ({ player, className }) => {
  const shown = useScoreFlash(player.lastScoreAddition);
  if (shown === null) return null;
  return (
    <span key={player.lastScoreAddition?.timestamp} className={`score-up display absolute rounded-full bg-black/70 px-2 text-[#FFD86B] ${className}`}>
      {shown > 0 ? `+${shown}` : shown}
    </span>
  );
};

/** « L'IA » donne I, « IA 2 » donne 2. */
const initialOf = (name: string): string =>
  name.match(/\d$/)?.[0] ?? Array.from(name.replace(/^(l['’]|ال)/i, ''))[0]?.toUpperCase() ?? '';

/** L'étoile du joueur ; « IA » quand elle joue à la place d'un absent. */
const Avatar: React.FC<{ player: Player; active: boolean; className: string; aiLabel?: string }> = ({ player, active, className, aiLabel }) => (
  <svg viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
    <polygon points={starPoints(20, 20, 20)} fill={active ? 'var(--color-ui-primary)' : 'var(--color-secondary-accent)'} />
    <text x="20" y="26" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff">{aiLabel ?? initialOf(player.name)}</text>
  </svg>
);

/** Le joueur dont c'est le tour est entièrement doré. */
const frame = (active: boolean): React.CSSProperties => active
  ? { background: 'var(--color-accent)', color: 'var(--color-text-on-accent)' }
  : { background: 'var(--color-ui-primary)', boxShadow: '0 0 0 1.5px var(--color-accent-translucent)' };
const soft = (active: boolean) => (active ? '' : 'text-[var(--color-text-secondary)]');
const gold = (active: boolean) => (active ? '' : 'text-[var(--color-accent)]');

/** Bandeau horizontal : le joueur, et l'adversaire d'en face. */
const PlayerDisplay: React.FC<PlayerDisplayProps & { ref?: React.Ref<HTMLDivElement> }> = ({ player, isCurrentPlayer, isDealer, isAway, clock, note, ref }) => {
  const { t, dir } = useText();
  return (
    <div ref={ref} data-seat={player.id} className={`relative mx-auto flex h-[46px] w-full max-w-sm items-center gap-2.5 rounded-full pl-1 pr-4 transition-colors duration-300 ${isCurrentPlayer ? 'on-turn' : ''}`} style={frame(isCurrentPlayer)}>
      {clock ? <TurnClock {...clock} className="-my-2 -ml-1 h-[58px] w-[58px]" /> : <Avatar player={player} active={isCurrentPlayer} className="h-10 w-10" aiLabel={isAway ? t('aiShort') : undefined} />}
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate font-bold">{player.name}</div>
        <div dir={dir} className={`truncate text-left text-[13px] ${soft(isCurrentPlayer)}`}>
          {note && <b>{note} · </b>}{isAway && <b>{t('absentPlays')} · </b>}{player.captured.length} {t('captured')}{isDealer && ` · ${t('dealer')}`}
        </div>
      </div>
      <div className="relative whitespace-nowrap">
        <ScoreFlash player={player} className="right-full mr-3 text-2xl" />
        <span className={`display text-3xl ${gold(isCurrentPlayer)}`}>{player.score}</span>
        <span className={`text-[13px] ${soft(isCurrentPlayer)}`}> / {WINNING_SCORE}</span>
      </div>
    </div>
  );
};

interface SideSeatProps extends PlayerDisplayProps {
  side: 'left' | 'right';
  ref?: React.Ref<HTMLDivElement>;
  handRef?: React.Ref<HTMLDivElement>;
}

/** Joueur assis à gauche ou à droite du tapis (parties à 3 et 4). */
export const SideSeat: React.FC<SideSeatProps> = ({ player, isCurrentPlayer, isDealer, isAway, clock, side, ref, handRef }) => {
  const { t, dir } = useText();
  return (
    <div
      ref={ref}
      data-seat={player.id}
      className={`absolute top-1/2 z-10 flex w-[60px] -translate-y-1/2 flex-col items-center rounded-2xl px-1 py-2 text-center leading-tight transition-colors whitespace-nowrap duration-300 tab:w-[92px] tab:py-3 ${side === 'left' ? 'left-0' : 'right-0'} ${isCurrentPlayer ? 'on-turn' : ''}`}
      style={frame(isCurrentPlayer)}
    >
      {clock
        ? <TurnClock {...clock} className="-mt-3 h-12 w-12 tab:-mt-5 tab:h-[68px] tab:w-[68px]" />
        : <Avatar player={player} active={isCurrentPlayer} className="h-9 w-9 tab:h-12 tab:w-12" aiLabel={isAway ? t('aiShort') : undefined} />}
      <div className="mt-1 w-full truncate text-sm font-bold">{player.name}</div>
      <div className="relative">
        <span className={`display text-2xl tab:text-4xl ${gold(isCurrentPlayer)}`}>{player.score}</span>
        <ScoreFlash player={player} className={`top-0 text-2xl ${side === 'left' ? 'left-full ml-4' : 'right-full mr-4'}`} />
      </div>
      <div dir={dir} className={`text-[13px] ${soft(isCurrentPlayer)}`}>{player.captured.length} {t('captured')}</div>
      <div ref={handRef} className="mt-1.5 flex h-[74px] flex-col items-center tab:h-[116px]">
        {player.hand.map((card, i) => (
          <div key={card.id} className={i ? '-mt-[31px] tab:-mt-[50px]' : ''}><Card card={card} isFaceUp={false} size="tiny" /></div>
        ))}
      </div>
      <div className={`mt-1 text-[13px] font-bold ${gold(isCurrentPlayer)} ${isDealer || isAway ? '' : 'invisible'}`}>{t(isAway ? 'aiPlays' : 'dealer')}</div>
    </div>
  );
};

export default PlayerDisplay;
