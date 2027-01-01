import React from 'react';
import { starPoints } from '../patterns';

// Fanous marocain en laiton : dôme gravé, corps ajouré d'étoiles, lumière intérieure.
export const LanternDefs: React.FC = () => (
  <defs>
    <linearGradient id="brass">
      <stop stopColor="#4A2508" /><stop offset=".16" stopColor="#A8691C" /><stop offset=".34" stopColor="#FFE9A6" />
      <stop offset=".5" stopColor="#D69A35" /><stop offset=".78" stopColor="#8A5013" /><stop offset="1" stopColor="#3A1B05" />
    </linearGradient>
    <linearGradient id="rail" x2="0" y2="1">
      <stop stopColor="#A8691C" /><stop offset=".35" stopColor="#FFE9A6" /><stop offset="1" stopColor="#6B3A0C" />
    </linearGradient>
    <linearGradient id="brassShade">
      <stop stopColor="#2A1203" stopOpacity=".75" /><stop offset=".3" stopColor="#2A1203" stopOpacity="0" />
      <stop offset=".62" stopColor="#2A1203" stopOpacity="0" /><stop offset="1" stopColor="#2A1203" stopOpacity=".8" />
    </linearGradient>
    <radialGradient id="flame">
      <stop stopColor="#FFFFFF" /><stop offset=".3" stopColor="#FFF6C4" /><stop offset=".68" stopColor="#FFD65C" /><stop offset="1" stopColor="#FF9A2E" />
    </radialGradient>
    <radialGradient id="halo">
      <stop stopColor="#FFE08A" stopOpacity=".95" /><stop offset=".25" stopColor="#FFC857" stopOpacity=".72" /><stop offset=".55" stopColor="#FFAE3A" stopOpacity=".28" /><stop offset="1" stopColor="#FFA02A" stopOpacity="0" />
    </radialGradient>
    {/* Lumière qui déborde devant le métal quand la lampe est allumée */}
    <radialGradient id="bloom">
      <stop stopColor="#FFFBE0" stopOpacity=".95" /><stop offset=".35" stopColor="#FFE48C" stopOpacity=".7" /><stop offset="1" stopColor="#FFB53C" stopOpacity="0" />
    </radialGradient>
    {/* Moucharabieh : le laiton entre les étoiles, la lumière au travers */}
    <pattern id="lattice" width="11" height="11" patternUnits="userSpaceOnUse" x="-5.5" y="0">
      <rect width="11" height="11" fill="url(#latticeMetal)" />
      <polygon points={starPoints(5.5, 5.5, 4.5)} fill="#FFF3B0" stroke="#5A2F0A" strokeWidth=".5" />
      <circle cx="5.5" cy="5.5" r="1.1" fill="#A8691C" />
      {[[0, 0], [11, 0], [0, 11], [11, 11]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={x - 1.5} y={y - 1.5} width="3" height="3" transform={`rotate(45 ${x} ${y})`} fill="#FFC24A" stroke="#5A2F0A" strokeWidth=".4" />
      ))}
    </pattern>
    <linearGradient id="latticeMetal" x2="1" y2="1"><stop stopColor="#C98C2E" /><stop offset="1" stopColor="#8A5013" /></linearGradient>
  </defs>
);

/** Hauteur de la tringle sous le titre, où sont suspendues les lampes. */
const RAIL_Y = -14;

export const Rail: React.FC = () => (
  <g>
    <rect x="-12" y={RAIL_Y - 3} width="344" height="6" rx="3" fill="url(#rail)" stroke="#3A1B05" strokeWidth=".7" />
    {[-12, 332].map(cx => <circle key={cx} cx={cx} cy={RAIL_Y} r="6" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".7" />)}
    {[4, 317].map(cx => <rect key={cx} x={cx - 4} y={RAIL_Y - 5} width="8" height="10" rx="2" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".7" />)}
  </g>
);

const BODY = 'M-19 47C-32 60-33 84-21 101H21C33 84 32 60 19 47Z';
const DOME = 'M-21 41C-21 30-9 27-5 13H5C9 27 21 30 21 41Z';
const engraving = { fill: 'none', stroke: '#5A2F0A', strokeWidth: 0.8, strokeLinecap: 'round' } as const;

/** Bande gravée : filets, chevrons et perles. */
const Collar: React.FC<{ y: number; half: number }> = ({ y, half }) => {
  const n = Math.round(half / 2.6);
  const step = (half * 2) / n;
  return (
    <g>
      <rect x={-half} y={y} width={half * 2} height="7" rx="1.6" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".6" />
      <path d={`M${-half + 1} ${y + 1.5}H${half - 1}M${-half + 1} ${y + 5.5}H${half - 1}`} {...engraving} strokeWidth=".5" />
      <path d={`M${-half} ${y + 5}${Array.from({ length: n }, () => `l${step / 2}-3 ${step / 2} 3`).join('')}`} {...engraving} strokeWidth=".7" />
    </g>
  );
};

interface LanternProps { x: number; length: number; scale?: number; delay: string }

const Lantern: React.FC<LanternProps> = ({ x, length, scale = 1, delay }) => (
  <g className="sway" style={{ animationDelay: delay, transformOrigin: `${x}px ${RAIL_Y}px` }}>
    <g transform={`translate(${x} ${length}) scale(${scale})`}>
      <circle cy="76" r="118" fill="url(#halo)" className="flicker" style={{ animationDelay: delay }} />
      {/* Chaîne */}
      {Array.from({ length: Math.ceil((length - RAIL_Y) / scale / 6.4) }, (_, i) => (
        <ellipse key={i} cy={-4 - i * 6.4} rx={i % 2 ? 1 : 2.3} ry="4" fill="none" stroke={i % 2 ? '#8A5013' : '#D9A441'} strokeWidth="1.3" />
      ))}
      <circle cy="3" r="4.5" fill="none" stroke="url(#brass)" strokeWidth="2.2" />
      <path d="M-5 13C-7 9-3 8 0 7 3 8 7 9 5 13Z" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".6" />

      {/* Dôme gravé et percé */}
      <path d={DOME} fill="url(#brass)" stroke="#3A1B05" strokeWidth=".8" />
      <path d="M0 14V40M-3 14C-5 27-12 31-12 40M3 14C5 27 12 31 12 40" {...engraving} />
      <path d="M-20 38q3.4-5 6.7 0 3.3-5 6.6 0 3.4-5 6.7 0 3.3-5 6.7 0 3.3-5 6.6 0 3.4-5 6.7 0" {...engraving} />
      {[[-13.5, 34], [-6, 32], [6, 32], [13.5, 34], [-3, 24], [3, 24]].map(([cx, cy]) => (
        <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.25" fill="#FFE58A" stroke="#5A2F0A" strokeWidth=".4" />
      ))}
      <Collar y={41} half={23} />

      {/* Corps ajouré */}
      <path d={BODY} fill="url(#lattice)" stroke="#3A1B05" strokeWidth=".8" />
      <path d={BODY} fill="url(#brassShade)" />
      {/* Fenêtre centrale en arc */}
      <path d="M-10 97V72C-14 64-9 55 0 51 9 55 14 64 10 72V97Z" fill="url(#flame)" stroke="url(#brass)" strokeWidth="2.6" />
      <path d="M-10 97V72C-14 64-9 55 0 51 9 55 14 64 10 72V97Z" fill="none" stroke="#3A1B05" strokeWidth=".5" />
      <g fill="none" stroke="#7A430F" strokeWidth="1.1">
        <polygon points={starPoints(0, 74, 9.5)} fill="#FFF3B5" fillOpacity=".55" />
        <polygon points={starPoints(0, 74, 4.4)} fill="#C98C2E" />
        <path d="M0 52V64.500M0 83.500V96M-9.500 74h-1M9.500 74h1M-6.700 80.700L-10 88M6.700 80.700L10 88M-10 91L0 84 10 91" />
      </g>
      {/* Nervures */}
      <path d="M-19 48C-27 62-27 84-20 100M19 48C27 62 27 84 20 100" fill="none" stroke="url(#brass)" strokeWidth="1.800" />
      <Collar y={100} half={24} />

      <ellipse cy="75" rx="38" ry="44" fill="url(#bloom)" className="flicker" style={{ animationDelay: delay, mixBlendMode: 'screen' }} />

      {/* Culot et pampille */}
      <path d="M-19 107H19C17 115 7 116 4 123H-4C-7 116-17 115-19 107Z" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".8" />
      <path d="M-15 110q3.700 4 7.500 0 3.700 4 7.500 0 3.700 4 7.500 0 3.700 4 7.500 0M0 114V122" {...engraving} />
      <circle cy="126" r="3.400" fill="url(#brass)" stroke="#3A1B05" strokeWidth=".6" />
      <path d="M0 129C-4 136-3 141 0 143 3 141 4 136 0 129Z" fill="#1FB7AE" stroke="#D9A441" strokeWidth="1" />
      <path d="M-1 135C-1.500 137-1 139 0 140" stroke="#CFFFF8" strokeWidth=".8" fill="none" />
    </g>
  </g>
);

export default Lantern;
