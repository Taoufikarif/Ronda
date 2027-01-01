import React, { useEffect, useRef, useState } from 'react';
import { Player } from '../types';
import { WINNING_SCORE } from '../constants';
import { useText } from '../i18n';
import { starPoints } from '../patterns';
import Card from './Card';

interface PlayerDisplayProps {
  player: Player;
  isCurrentPlayer: boolean;
  isDealer: boolean;
  isAway?: boolean; // en ligne : absent, l'IA joue à sa place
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
    <span key={player.lastScoreAddition?.timestamp} className={`score-up display absolute text-[var(--color-accent)] ${className}`}>
      {shown > 0 ? `+${shown}` : shown}
    </span>
  );
};

/** « L'IA » donne I, « IA 2 » donne 2. */
const initialOf = (name: string): string =>
  name.match(/\d$/)?.[0] ?? Array.from(name.replace(/^l['’]/i, ''))[0]?.toUpperCase() ?? '';

const Avatar: React.FC<{ player: Player; active: boolean; className: string }> = ({ player, active, className }) => (
  <svg viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
    <polygon points={starPoints(20, 20, 20)} fill={active ? 'var(--color-accent)' : 'var(--color-secondary-accent)'} />
    <text x="20" y="26" textAnchor="middle" fontSize="16" fontWeight="700" fill={active ? 'var(--color-text-on-accent)' : '#fff'}>{initialOf(player.name)}</text>
  </svg>
);

const frame = (active: boolean): React.CSSProperties => ({
  background: 'var(--color-ui-primary)',
  boxShadow: active ? '0 0 0 3px var(--color-accent), 0 4px 14px var(--color-shadow)' : '0 0 0 1.5px var(--color-accent-translucent)',
});

/** Bandeau horizontal : le joueur, et l'adversaire d'en face. */
const PlayerDisplay: React.FC<PlayerDisplayProps & { ref?: React.Ref<HTMLDivElement> }> = ({ player, isCurrentPlayer, isDealer, isAway, ref }) => {
  const { t } = useText();
  return (
    <div ref={ref} data-seat={player.id} className="relative mx-auto flex h-[46px] w-full max-w-sm items-center gap-2.5 rounded-full pl-1 pr-4 transition-shadow duration-300" style={frame(isCurrentPlayer)}>
      <Avatar player={player} active={isCurrentPlayer} className="h-10 w-10" />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate font-bold">{player.name}</div>
        <div className="truncate text-[13px] text-[var(--color-text-secondary)]">
          {player.captured.length} {t('captured')}{isDealer && ` · ${t('dealer')}`}{isAway && ` · ${t('away')}`}
        </div>
      </div>
      <div className="relative whitespace-nowrap">
        <ScoreFlash player={player} className="right-full mr-3 text-2xl" />
        <span className="display text-3xl text-[var(--color-accent)]">{player.score}</span>
        <span className="text-[13px] text-[var(--color-text-secondary)]"> / {WINNING_SCORE}</span>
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
export const SideSeat: React.FC<SideSeatProps> = ({ player, isCurrentPlayer, isDealer, isAway, side, ref, handRef }) => {
  const { t } = useText();
  return (
    <div
      ref={ref}
      data-seat={player.id}
      className={`absolute top-1/2 z-10 flex w-[60px] -translate-y-1/2 flex-col items-center rounded-2xl px-1 py-2 text-center leading-tight transition-shadow whitespace-nowrap duration-300 tab:w-[92px] tab:py-3 ${side === 'left' ? 'left-0' : 'right-0'}`}
      style={frame(isCurrentPlayer)}
    >
      <Avatar player={player} active={isCurrentPlayer} className="h-9 w-9 tab:h-12 tab:w-12" />
      <div className="mt-1 w-full truncate text-sm font-bold">{player.name}</div>
      <div className="relative">
        <span className="display text-2xl text-[var(--color-accent)] tab:text-4xl">{player.score}</span>
        <ScoreFlash player={player} className={`top-0 text-2xl ${side === 'left' ? 'left-full ml-4' : 'right-full mr-4'}`} />
      </div>
      <div className="text-[13px] text-[var(--color-text-secondary)]">{player.captured.length} {t('captured')}</div>
      <div ref={handRef} className="mt-1.5 flex h-[74px] flex-col items-center tab:h-[116px]">
        {player.hand.map((card, i) => (
          <div key={card.id} className={i ? '-mt-[31px] tab:-mt-[50px]' : ''}><Card card={card} isFaceUp={false} size="tiny" /></div>
        ))}
      </div>
      <div className={`mt-1 text-[13px] font-bold text-[var(--color-accent)] ${isDealer || isAway ? '' : 'invisible'}`}>{t(isAway ? 'away' : 'dealer')}</div>
    </div>
  );
};

export default PlayerDisplay;
