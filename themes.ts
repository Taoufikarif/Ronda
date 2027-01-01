import { carpetBorder, carpetField, nightSky, starGlow, wood, zellige } from './patterns';

type BorderColors = [outer: string, band: string, a: string, b: string, line: string];
const carpet = (...borderColors: BorderColors) => ({ borderColors, border: carpetBorder(...borderColors) });

export interface Theme {
  id: string;
  name: { fr: string; en: string; ar: string };
  colors: {
    background: string;      // fond de page
    felt: string;            // centre du tapis
    accent: string;          // titres, boutons principaux
    secondaryAccent: string; // touches de couleur
    uiPrimary: string;       // panneaux et fenêtres
    textPrimary: string;
    textSecondary: string;
    textOnAccent: string;
    textOnFelt: string;
    shadow: string;
  };
  wall: string;   // motif du fond
  table: string;  // motif du centre du tapis
  border: string; // bordure du tapis
  borderColors: BorderColors; // mêmes couleurs, pour la porte de l'accueil
  glow?: string;  // lignes lumineuses du mur
}

export const themes: Theme[] = [
  {
    id: 'salon',
    name: { fr: 'Salon marocain', en: 'Moroccan salon', ar: 'الصالون المغربي' },
    colors: {
      background: '#0A3634', felt: '#7E1626', accent: '#F6C85A', secondaryAccent: '#C8452F', uiPrimary: '#0E4543',
      textPrimary: '#FFF8E7', textSecondary: '#CFE3DB', textOnAccent: '#3A1608', textOnFelt: '#FFE9C2', shadow: 'rgba(0,0,0,.55)',
    },
    wall: zellige('#0A3634', '#0F5552', '#0D4846', '#12605B', '#0C403D'),
    glow: starGlow('#35E0D6'),
    table: carpetField('#7E1626', '#94283A'),
    ...carpet('#4E0C18', '#0F5C5A', '#F0B63C', '#C8452F', '#FBF3DF'),
  },
  {
    id: 'riad',
    name: { fr: 'Riad bleu', en: 'Blue riad', ar: 'الرياض الزرق' },
    colors: {
      background: '#16339B', felt: '#F2E4C6', accent: '#FFD04A', secondaryAccent: '#E0672F', uiPrimary: '#1B3CAE',
      textPrimary: '#FFFFFF', textSecondary: '#D5DEFF', textOnAccent: '#14246B', textOnFelt: '#3A2A12', shadow: 'rgba(6,16,60,.5)',
    },
    wall: zellige('#16339B', '#3C5FD6', '#1D40B4', '#2A4FC6', '#1939A6'),
    table: carpetField('#F2E4C6', '#E3D0A6'),
    ...carpet('#16339B', '#FFFFFF', '#2450C8', '#FFD04A', '#E0672F'),
  },
  {
    id: 'cafe',
    name: { fr: 'Café du quartier', en: 'Neighbourhood café', ar: 'قهوة الحومة' },
    colors: {
      background: '#3A2114', felt: '#1F6B45', accent: '#F3DFA9', secondaryAccent: '#B4632A', uiPrimary: '#4A2A19',
      textPrimary: '#FFF7E8', textSecondary: '#E7D3B8', textOnAccent: '#3A2114', textOnFelt: '#F3EFD8', shadow: 'rgba(0,0,0,.55)',
    },
    wall: wood('#25130A', '#4A2A19', '#5C3621'),
    table: carpetField('#1F6B45', '#277A50'),
    ...carpet('#2B170D', '#7A4524', '#E2B45F', '#4A2A19', '#A9682F'),
  },
  {
    id: 'nuit',
    name: { fr: 'Nuit du désert', en: 'Desert night', ar: 'ليلة الصحرا' },
    colors: {
      background: '#1A1638', felt: '#2B2458', accent: '#F7B267', secondaryAccent: '#D1495B', uiPrimary: '#2A2354',
      textPrimary: '#FFF6EA', textSecondary: '#CFC8EE', textOnAccent: '#2A1636', textOnFelt: '#EFE7FF', shadow: 'rgba(0,0,0,.6)',
    },
    wall: nightSky('#1A1638', '#F7D9A8'),
    table: carpetField('#2B2458', '#3A3170'),
    ...carpet('#120F2A', '#4A2C5E', '#F7B267', '#D1495B', '#F4E3C8'),
  },
];
