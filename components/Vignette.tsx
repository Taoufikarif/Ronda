import React from 'react';
import { starPoints } from '../patterns';
import { useText } from '../i18n';

export interface VignetteInfo {
  title: string;
  lines: string[]; // qui, ou les annonces montrées
  points?: number;
}

const W = 300;

/** Cartouche fin aux pointes en accolade ; `inset` donne le filet intérieur. */
const outline = (h: number, inset: number): string => {
  const [l, r, t, b, m] = [inset, W - inset, 14 + inset, h - inset, (h + 14) / 2];
  const shoulder = 26;
  return `M${l + shoulder} ${t}H${r - shoulder}C${r - shoulder} ${t + 16} ${r - 10} ${m - 14} ${r} ${m}C${r - 10} ${m + 14} ${r - shoulder} ${b - 16} ${r - shoulder} ${b}`
    + `H${l + shoulder}C${l + shoulder} ${b - 16} ${l + 10} ${m + 14} ${l} ${m}C${l + 10} ${m - 14} ${l + shoulder} ${t + 16} ${l + shoulder} ${t}Z`;
};

/** Annonce brève au centre du tapis : Ronda, Tringa, Bouahed, Missa… */
const Vignette: React.FC<VignetteInfo> = ({ title, lines, points }) => {
  const { dir } = useText();
  const h = 112 + lines.length * 22;
  return (
    <div className="vignette relative" style={{ width: W, height: h, maxWidth: '88vw' }}>
      <svg viewBox={`0 0 ${W} ${h}`} width={W} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
        <path d={outline(h, 2)} fill="var(--color-ui-primary)" fillOpacity=".96" stroke="var(--color-accent)" strokeWidth="1.6" />
        <path d={outline(h, 8)} fill="none" stroke="var(--color-accent)" strokeWidth=".7" opacity=".7" pathLength={1} className="vignette-line" />
        <polygon points={starPoints(W / 2, 16, 14)} fill="var(--color-accent)" />
        <polygon points={starPoints(W / 2, 16, 11.8)} fill="var(--color-ui-primary)" />
        <polygon points={starPoints(W / 2, 16, 6)} fill="var(--color-secondary-accent)" />
      </svg>
      <div dir={dir} className="relative flex h-full flex-col items-center justify-center pt-5 text-center">
        <div className="vignette-title text-[2.35rem] text-[var(--color-accent)]">{title}</div>
        <svg viewBox="0 0 160 10" className="my-1.5 h-2.5 w-40" aria-hidden="true">
          <path d="M4 5H70M90 5H156" stroke="var(--color-accent)" strokeWidth=".9" opacity=".8" />
          <path d="M80 1l5 4-5 4-5-4z" fill="var(--color-accent)" />
        </svg>
        {lines.map((line, i) => (
          <div key={i} className="max-w-[246px] truncate leading-[22px]">
            <bdi>{line}</bdi>{points && i === lines.length - 1 ? <b className="text-[var(--color-accent)]"> <bdi dir="ltr">+{points}</bdi></b> : null}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Vignette;
