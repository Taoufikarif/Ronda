import { loadPreference, savePreference } from '../services/storage';

// Vibrations. Aujourd'hui par le navigateur (Android) ; Safari sur iPhone ne le permet pas.
// Dans les applications iOS et Android, seul ce fichier changera.

export const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;

let enabled = loadPreference('vibration') !== 'off';
export const isVibrationOn = () => enabled;
export const setVibrationOn = (on: boolean) => {
  enabled = on;
  savePreference('vibration', on ? 'on' : 'off');
  if (on) vibrateTurn();
};

/** Brève vibration : c'est à toi de jouer. */
export const vibrateTurn = () => {
  if (enabled && canVibrate() && !document.hidden) try { navigator.vibrate(70); } catch { /* sans importance */ }
};
