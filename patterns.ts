// Motifs marocains dessinés en SVG pour le projet (zellige, tapis, bois, ciel).
const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const svg = (w: number, h: number, body: string) =>
  uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

/** Étoile à huit branches (khatim). */
export const starPoints = (cx: number, cy: number, r: number, inner = 0.745): string =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI * i) / 8 - Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    return `${(cx + d * Math.cos(a)).toFixed(2)},${(cy + d * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
const star = (cx: number, cy: number, r: number, fill: string) => `<polygon points="${starPoints(cx, cy, r)}" fill="${fill}"/>`;

export const zellige = (ground: string, line: string, tile: string, core: string, cross: string): string => {
  const corners = [[0, 0], [72, 0], [0, 72], [72, 72]]
    .map(([x, y]) => `<rect x="${x - 15}" y="${y - 15}" width="30" height="30" transform="rotate(45 ${x} ${y})" fill="${cross}"/><circle cx="${x}" cy="${y}" r="6" fill="${line}"/>`)
    .join('');
  return svg(72, 72, `<rect width="72" height="72" fill="${ground}"/>${corners}${star(36, 36, 35, line)}${star(36, 36, 30.5, tile)}${star(36, 36, 16, core)}${star(36, 36, 7, ground)}`);
};

/** Contours turquoise des étoiles, posés sur le zellige : un trait net et un halo. */
export const starGlow = (color: string): string => {
  const line = (r: number, width: number, opacity: number) =>
    `<polygon points="${starPoints(36, 36, r)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" opacity="${opacity}"/>`;
  return svg(72, 72, line(32.5, 7, 0.1) + line(32.5, 4, 0.2) + line(32.5, 1.3, 0.95) + line(16, 3.5, 0.14) + line(16, 1, 0.6));
};

/** Bordure de tapis, découpée en 9 morceaux par border-image (tranches de 40). */
export const carpetBorder = (outer: string, band: string, a: string, b: string, line: string): string => {
  const size = 120;
  const side = `<rect x="40" width="40" height="40" fill="${band}"/><rect x="40" width="40" height="5" fill="${outer}"/><rect x="40" y="5" width="40" height="2" fill="${line}"/><rect x="40" y="31" width="40" height="2" fill="${line}"/><rect x="40" y="33" width="40" height="7" fill="${outer}"/><path d="M40 40l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6z" fill="${a}"/><path d="M60 8L73 19 60 30 47 19z" fill="${a}"/><path d="M60 13L67 19 60 25 53 19z" fill="${b}"/><path d="M40 12l7 7-7 7zM80 12l-7 7 7 7z" fill="${line}"/>`;
  const corner = `<rect width="40" height="40" fill="${outer}"/><rect x="5" y="5" width="28" height="28" fill="${band}" stroke="${line}" stroke-width="2"/>${star(19, 19, 12.5, a)}${star(19, 19, 6, b)}`;
  const turn = (body: string, n: number) => `<g transform="rotate(${n * 90} 60 60)">${body}</g>`;
  return svg(size, size, [0, 1, 2, 3].map(n => turn(side, n) + turn(corner, n)).join(''));
};

/** Semis discret pour le centre du tapis : les cartes doivent rester lisibles. */
export const carpetField = (ground: string, motif: string): string =>
  svg(64, 64, `<rect width="64" height="64" fill="${ground}"/><path d="M16 9l7 7-7 7-7-7zM48 41l7 7-7 7-7-7z" fill="none" stroke="${motif}" stroke-width="1.6"/><path d="M48 13v6M45 16h6M16 45v6M13 48h6" stroke="${motif}" stroke-width="1.6"/>`);

export const wood = (dark: string, mid: string, light: string): string =>
  svg(320, 240, `<rect width="320" height="240" fill="${mid}"/>${[0, 60, 120, 180].map((y, i) =>
    `<rect y="${y}" width="320" height="60" fill="${i % 2 ? light : mid}" opacity=".55"/><path d="M0 ${y + 14}q80-9 160 0t160 0M0 ${y + 29}q80 8 160 0t160 0M0 ${y + 46}q80-6 160 0t160 0" stroke="${dark}" stroke-width="1.5" fill="none" opacity=".45"/><rect y="${y}" width="320" height="2.5" fill="${dark}"/><rect x="${(i * 130 + 60) % 320}" y="${y}" width="2.5" height="60" fill="${dark}"/>`).join('')}`);

export const nightSky = (ground: string, dot: string): string =>
  svg(180, 180, `<rect width="180" height="180" fill="${ground}"/>${star(34, 40, 6, dot)}${star(130, 118, 4.5, dot)}${[[90, 22], [160, 50], [60, 100], [20, 150], [100, 160], [150, 165], [118, 66]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${dot}" opacity=".7"/>`).join('')}`);
