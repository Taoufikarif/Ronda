// Dessine l'icône de l'app : la Ronda de 10 sur le mur à étoiles de l'accueil.
// `icon()` renvoie une page web : en faire une image de 1024 px, puis la réduire (512, 192, 180).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { starGlow } from '../patterns';
import { themes } from '../themes';

const theme = themes[0];
const CARDS = [{ src: 'espadas_10.png', angle: -14, x: 118, y: 144 }, { src: 'oros_10.png', angle: 12, x: 186, y: 135 }];
const W = 138, H = 200;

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
    <svg viewBox="12 0 280 280" width="1024" height="1024" style={{ position: 'absolute', inset: 0 }}>{cards(images)}</svg>
  );
  const wall = theme.wall.replace(/"/g, "'");
  return `<!doctype html><style>body{margin:0;width:1024px;height:1024px;position:relative;overflow:hidden;background:${theme.colors.background} ${wall} center/292px}div{position:absolute;inset:0;background:radial-gradient(circle,rgba(53,224,214,.28),transparent 62%)}div+div{background:${starGlow('#35E0D6')} center/292px}</style><div></div><div></div>${renderToStaticMarkup(body)}`;
};
