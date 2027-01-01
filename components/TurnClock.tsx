import React, { useEffect, useState } from 'react';
import { TURN_SECONDS } from '../constants';
import { useText } from '../i18n';
import { play } from '../services/sound';

export interface Clock { deadline: number; now: () => number; mine?: boolean }

const R = 17.5;
const LENGTH = 2 * Math.PI * R;

/** Secondes restantes, à l'heure du serveur. */
export const useSecondsLeft = ({ deadline, now }: Clock): number => {
  const [left, setLeft] = useState(() => deadline - now());
  useEffect(() => {
    const update = () => setLeft(deadline - now());
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [deadline, now]);
  return Math.max(0, Math.ceil(left / 1000));
};

/** Remplace l'étoile du joueur dont c'est le tour ; devient rouge pendant les 5 dernières secondes. */
const TurnClock: React.FC<Clock & { className: string }> = ({ deadline, now, mine, className }) => {
  const { t } = useText();
  const seconds = Math.min(TURN_SECONDS, useSecondsLeft({ deadline, now }));
  useEffect(() => { if (mine && seconds > 0 && seconds <= 5) play('tick'); }, [mine, seconds]);
  const color = seconds <= 5 ? '#FF5A4A' : 'var(--color-accent)';
  return (
    <svg viewBox="0 0 40 40" className={`shrink-0 ${className}`} role="timer" aria-label={t('seconds', { n: seconds })}>
      <circle cx="20" cy="20" r="20" fill="var(--color-ui-primary)" />
      <circle cx="20" cy="20" r={R} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="3.5" />
      <circle
        cx="20" cy="20" r={R} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" transform="rotate(-90 20 20)"
        strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - seconds / TURN_SECONDS)} style={{ transition: 'stroke-dashoffset .3s linear' }}
      />
      <text x="20" y="26" textAnchor="middle" fontSize="17" fontWeight="700" fill={seconds <= 5 ? '#FF8A7D' : '#fff'}>{seconds}</text>
    </svg>
  );
};

export default TurnClock;
