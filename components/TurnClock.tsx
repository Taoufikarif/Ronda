import React, { useEffect, useState } from 'react';
import { useText } from '../i18n';

const TURN_SECONDS = 20;

/** Temps restant pour jouer ; devient rouge pendant les 5 dernières secondes. */
const TurnClock: React.FC<{ deadline: number; now: () => number; mine: boolean }> = ({ deadline, now, mine }) => {
  const { t } = useText();
  const [left, setLeft] = useState(() => deadline - now());
  useEffect(() => {
    const update = () => setLeft(deadline - now());
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [deadline, now]);

  const seconds = Math.min(TURN_SECONDS, Math.max(0, Math.ceil(left / 1000)));
  const urgent = seconds <= 5;
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-20 flex h-7 -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--color-ui-primary)] px-3 text-[var(--color-text-primary)] ring-2 ring-[var(--color-accent)]" role="timer" aria-label={t('seconds', { n: seconds })}>
      <div className="h-2 w-16 overflow-hidden rounded-full bg-black/40">
        <div className="h-full rounded-full" style={{ width: `${(seconds / TURN_SECONDS) * 100}%`, background: urgent ? '#FF5A4A' : 'var(--color-accent)', transition: 'width .25s linear' }} />
      </div>
      <span className={`display text-lg ${mine && urgent ? 'animate-pulse text-[#FF8A7D]' : ''}`}>{seconds}</span>
    </div>
  );
};

export default TurnClock;
