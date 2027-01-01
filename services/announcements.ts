import { Announcement, Card, PlayerId, Rank } from '../types';

// Règles des annonces (Ronda / Tringa), indépendantes de l'affichage.
//
// 1. Les annonces possibles dépendent de la main reçue à la donne.
// 2. On annonce avant de jouer sa première carte de la donne, sinon c'est perdu.
// 3. Les points sont donnés dès l'annonce. Si un autre joueur annonce plus fort,
//    il prend la somme de tous les points annoncés pendant la donne.
// 4. Une Tringa bat toujours une Ronda. À type égal, la carte la plus haute gagne.
// 5. À égalité parfaite (même type, même carte), chacun garde ses propres points.

export const announcementPoints = (a: Announcement): number => (a.count === 3 ? 5 : 1);

/** Positif si `a` est plus forte que `b`, 0 si elles sont égales. */
export const compareAnnouncements = (a: Announcement, b: Announcement): number =>
  a.count !== b.count ? a.count - b.count : a.rank - b.rank;

export const findAnnouncementsInHand = (hand: Card[]): Announcement[] => {
  const counts = new Map<Rank, number>();
  hand.forEach(card => counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1));

  const found: Announcement[] = [];
  counts.forEach((count, rank) => {
    // Quatre cartes identiques valent une Tringa et une Ronda.
    if (count >= 3) found.push({ rank, count: 3 });
    if (count === 2 || count === 4) found.push({ rank, count: 2 });
  });
  return found.sort((a, b) => compareAnnouncements(b, a));
};

export type AnnouncementAwards = Partial<Record<PlayerId, number>>;

/** Points d'annonce de chaque joueur. Fonctionne pour 2, 3 ou 4 joueurs. */
export const resolveAnnouncements = (
  claims: { playerId: PlayerId; announcements: Announcement[] }[],
): AnnouncementAwards => {
  const sum = (list: Announcement[]) => list.reduce((total, a) => total + announcementPoints(a), 0);
  const ranked = claims
    .filter(c => c.announcements.length > 0)
    .map(c => ({ ...c, top: [...c.announcements].sort((a, b) => compareAnnouncements(b, a))[0] }))
    .sort((a, b) => compareAnnouncements(b.top, a.top));
  if (ranked.length === 0) return {};

  const leaders = ranked.filter(c => compareAnnouncements(c.top, ranked[0].top) === 0);
  return leaders.length === 1
    ? { [leaders[0].playerId]: sum(ranked.flatMap(c => c.announcements)) }
    : Object.fromEntries(leaders.map(c => [c.playerId, sum(c.announcements)]));
};
