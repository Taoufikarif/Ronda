import React from 'react';
import { starPoints } from '../patterns';

// Porte marocaine dont le contour reprend la bordure du tapis de jeu (mêmes motifs, mêmes couleurs).
export const ARCH = 'M52 292V176C24 128 48 40 160 18C272 40 296 128 268 176V292Z';

type Point = { x: number; y: number };

/** Moitié gauche, du coin bas jusqu'au sommet, en points rapprochés. */
const leftSide = (): Point[] => {
  const bezier = (t: number, a: number, b: number, c: number, d: number) =>
    (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  const side = Array.from({ length: 60 }, (_, i) => ({ x: 52, y: 292 - (116 * i) / 60 }));
  const curve = Array.from({ length: 241 }, (_, i) => ({ x: bezier(i / 240, 52, 24, 48, 160), y: bezier(i / 240, 176, 128, 40, 18) }));
  return [...side, ...curve];
};

/** Points espacés régulièrement, avec l'angle du trait, en laissant une marge aux deux bouts. */
const spread = (line: Point[], step: number, margin: number) => {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
  const usable = lengths[lengths.length - 1] - margin * 2;
  const n = Math.max(1, Math.round(usable / step));
  return Array.from({ length: n + 1 }, (_, k) => {
    const d = margin + (usable * k) / n;
    const i = Math.min(line.length - 1, Math.max(1, lengths.findIndex(l => l >= d)));
    const [a, b] = [line[i - 1], line[i]];
    const f = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  });
};

const left = leftSide();
const right = [...left].reverse().map(p => ({ x: 320 - p.x, y: p.y })); // du sommet au coin droit
const bottom = [{ x: 268, y: 292 }, { x: 52, y: 292 }];
const SIDES = [left, right, bottom];

const DIAMONDS = SIDES.flatMap(line => spread(line, 19, 24));
const DOTS = SIDES.flatMap(line => {
  const d = spread(line, 19, 24);
  return d.slice(1).map((p, i) => ({ x: (p.x + d[i].x) / 2, y: (p.y + d[i].y) / 2, angle: p.angle }));
});
const FRINGE = SIDES.flatMap(line => spread(line, 5.4, 13));

const place = (p: Point & { angle: number }) => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.angle.toFixed(1)})`;

const Medallion: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-15" y="-15" width="30" height="30" fill="var(--b-outer)" />
    <rect x="-11.500" y="-11.500" width="23" height="23" fill="var(--b-band)" stroke="var(--b-line)" strokeWidth="1.600" />
    <polygon points={starPoints(0, 0, 9.5)} fill="var(--b-a)" />
    <polygon points={starPoints(0, 0, 4.5)} fill="var(--b-b)" />
  </g>
);

const CarpetArch: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <g>
    <defs>
      <clipPath id="arch"><path d={ARCH} /></clipPath>
      <radialGradient id="glow" cx=".5" cy=".5" r=".6">
        <stop stopColor="var(--color-accent)" stopOpacity=".45" />
        <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d={ARCH} fill="var(--color-felt)" />
    <g clipPath="url(#arch)">{children}</g>
    <g fill="none" strokeLinejoin="miter">
      <path d={ARCH} stroke="var(--b-outer)" strokeWidth="28" />
      <path d={ARCH} stroke="var(--b-line)" strokeWidth="21" />
      <path d={ARCH} stroke="var(--b-band)" strokeWidth="18" />
    </g>
    {/* Le tracé va dans le sens horaire : l'intérieur est du côté +y */}
    {FRINGE.map((p, i) => <path key={i} transform={place(p)} d="M-2.700 14L0 10.800 2.700 14Z" fill="var(--b-a)" />)}
    {DIAMONDS.map((p, i) => (
      <g key={i} transform={place(p)}>
        <path d="M-7.500 0L0-6.500 7.500 0 0 6.500Z" fill="var(--b-a)" />
        <path d="M-4 0L0-3.500 4 0 0 3.500Z" fill="var(--b-b)" />
      </g>
    ))}
    {DOTS.map((p, i) => <path key={i} transform={place(p)} d="M-3 0L0-4 3 0 0 4Z" fill="var(--b-line)" />)}
    <Medallion x={52} y={292} />
    <Medallion x={268} y={292} />
    <g transform="rotate(45 160 20)"><Medallion x={160} y={20} /></g>
  </g>
);

export default CarpetArch;
