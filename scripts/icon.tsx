// Dessine l'icône de l'app : la porte de l'accueil et la Ronda de 10.
// `icon()` renvoie une page web : en faire une image de 1024 px, puis la réduire (512, 192, 180).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CarpetArch from '../components/CarpetArch';
import { starGlow, starPoints } from '../patterns';
import { themes } from '../themes';

const theme = themes[0];
const names = ['outer', 'band', 'a', 'b', 'line'];
const vars = names.map((n, i) => `--b-${n}:${theme.borderColors[i]}`).join(';')
  + `;--color-accent:${theme.colors.accent};--color-felt:${theme.colors.felt};--color-secondary-accent:${theme.colors.secondaryAccent}`;

const CARDS = [{ src: 'espadas_10.png', angle: -14, x: 128, y: 160 }, { src: 'oros_10.png', angle: 12, x: 189, y: 152 }];
const W = 124, H = 180;

const cards = (images: Record<string, string>) => CARDS.map(({ src, angle, x, y }) => (
  <g key={src} transform={`translate(${x} ${y}) rotate(${angle}) translate(${-W / 2} ${-H / 2})`}>
    <rect x="2" y="6" width={W + 2} height={H} rx="9" fill="#000" opacity=".38" />
    <image href={images[src]} width={W} height={H} preserveAspectRatio="xMidYMid slice" style={{ clipPath: 'inset(0 round 8px)' }} />
    <rect width={W} height={H} rx="8" fill="none" stroke="#1d1a18" strokeOpacity=".5" />
  </g>
));

/** Page de 1024 × 1024 à photographier ; les coins seront arrondis par le téléphone. */
export const icon = (images: Record<string, string>): string => {
  const body = (
    <svg viewBox="22 2 276 276" width="1024" height="1024" style={{ position: 'absolute', inset: 0 }}>
      <CarpetArch>
        <rect width="320" height="300" fill="url(#glow)" />
        <polygon points={starPoints(160, 156, 116)} fill="var(--color-accent)" opacity=".2" />
      </CarpetArch>
      {cards(images)}
    </svg>
  );
  return `<!doctype html><style>body{margin:0;width:1024px;height:1024px;position:relative;overflow:hidden;${vars};background:${theme.colors.background} ${theme.wall.replace(/"/g, "'")} center/230px}#g{position:absolute;inset:0;background:${starGlow('#35E0D6')} center/230px}</style><div id="g"></div>${renderToStaticMarkup(body)}`;
};
