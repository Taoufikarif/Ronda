import React from 'react';
import { cardFileUrl } from '../cardSets';
import { Lang, LANGUAGES, useText } from '../i18n';
import { starPoints } from '../patterns';
import CarpetArch from './CarpetArch';
import Lantern, { LanternDefs, Rail } from './Lantern';

interface MainMenuProps {
  onPlay: () => void;
  onOnline?: () => void;
  onTutorial: () => void;
  onDifficulty: () => void;
  onThemes: () => void;
  onAbout: () => void;
  onLangChange: (lang: Lang) => void;
  onTestWin?: () => void;
}

// La Ronda de 10 : l'emblème du jeu, identique à l'icône.
const FAN = [
  { file: 'espadas_10', angle: -15, dx: -23 },
  { file: 'oros_10', angle: 15, dx: 23 },
];

const MainMenu: React.FC<MainMenuProps> = ({ onPlay, onOnline, onTutorial, onDifficulty, onThemes, onAbout, onLangChange, onTestWin }) => {
  const { t, dir, lang } = useText();

  return (
    <div className="shade flex h-full w-full flex-col items-center justify-center overflow-hidden px-5 pb-4">
      <h1 className="display title mt-3 shrink-0 text-[var(--color-accent)]" style={{ fontSize: 'min(3.9rem, 14vw, 10dvh)', textShadow: '0 3px 0 var(--color-secondary-accent), 0 8px 18px var(--color-shadow)' }}>
        <span>Ronda</span>
        <span lang="ar" dir="rtl" className="arabic">روندا</span>
      </h1>

      <svg viewBox="-24 -26 368 340" className="-mx-3 mb-5 mt-1 min-h-0 overflow-visible w-[calc(100%+1.5rem)] max-w-[600px] shrink" style={{ maxHeight: '56dvh', aspectRatio: '368 / 340' }} aria-hidden="true">
        <LanternDefs />
        <CarpetArch>
          <rect width="320" height="300" fill="url(#glow)" />
          <polygon points={starPoints(160, 158, 100)} fill="var(--color-accent)" opacity=".16" />
          <polygon points={starPoints(160, 158, 74)} fill="none" stroke="var(--color-accent)" strokeWidth="2" opacity=".6" />
        </CarpetArch>
        {FAN.map(({ file, angle, dx }) => (
          <g key={file} transform={`translate(${160 + dx} 158) rotate(${angle}) translate(-44 -66)`}>
            <rect x="2" y="4" width="88" height="132" rx="7" fill="#000" opacity=".3" />
            <image href={cardFileUrl('traditional', file)} width="88" height="132" preserveAspectRatio="xMidYMid slice" style={{ clipPath: 'inset(0 round 6px)' }} />
            <rect width="88" height="132" rx="6" fill="none" stroke="#1d1a18" strokeOpacity=".45" />
          </g>
        ))}
        <Lantern x={4} length={12} scale={0.55} delay="0s" />
        <Lantern x={317} length={62} scale={0.55} delay="-2.5s" />
        <Rail />
      </svg>

      <p className="mb-3 shrink-0 rounded-full bg-[var(--color-background)] px-4 py-0.5 text-base">{t('tagline')}</p>

      <div dir={dir} className="w-full max-w-sm shrink-0 space-y-3">
        <button onClick={onPlay} className="btn btn-main display w-full text-2xl" style={{ minHeight: 60 }}>{t('play')}</button>
        {onOnline && <button onClick={onOnline} className="btn btn-soft display w-full text-xl" style={{ minHeight: 54, borderWidth: 2.5 }}>{t('playOnline')}</button>}
        <div className="grid grid-cols-2 gap-3">
          <button onClick={onTutorial} className="btn btn-soft">{t('rules')}</button>
          <button onClick={onDifficulty} className="btn btn-soft">{t('level')}</button>
          <button onClick={onThemes} className="btn btn-soft">{t('style')}</button>
          <button onClick={onAbout} className="btn btn-soft">{t('about')}</button>
        </div>
        <div dir="ltr" role="group" aria-label={t('language')} className="mx-auto !mt-2 flex w-fit items-center rounded-full bg-[var(--color-background)] px-1">
          {LANGUAGES.map(l => (
            <button key={l.id} lang={l.id} data-lang={l.id} aria-pressed={lang === l.id} onClick={() => onLangChange(l.id)}
              className={`min-h-[44px] px-4 text-[15px] ${lang === l.id ? 'font-bold text-[var(--color-accent)] underline decoration-2 underline-offset-8' : 'text-[var(--color-text-secondary)]'}`}>{l.name}</button>
          ))}
        </div>
        {onTestWin && <button onClick={onTestWin} className="mx-auto block min-h-[44px] rounded-full bg-[var(--color-background)] px-4 text-sm font-bold underline">{t('testWin')}</button>}
      </div>
    </div>
  );
};

export default MainMenu;
