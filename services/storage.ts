import { GameState, GamePhase } from '../types';

const STORAGE_KEY = 'ronda_saved_game_v3';

export const saveGame = (state: GameState) => {
  try {
    // We don't save if the game is over, effectively clearing it logic-wise, 
    // but explicit clearing is safer.
    if (state.phase === GamePhase.GameOver) {
      clearSavedGame();
      return;
    }
    const serializedState = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serializedState);
  } catch (e) {
    console.warn('Failed to save game state:', e);
  }
};

export const loadGame = (): GameState | null => {
  try {
    const serializedState = localStorage.getItem(STORAGE_KEY);
    if (!serializedState) return null;
    const state = JSON.parse(serializedState) as GameState;
    return { ...state, order: state.order ?? ['player', 'ai'] }; // parties enregistrées avant le jeu à 3 et 4
  } catch (e) {
    console.warn('Failed to load game state:', e);
    return null;
  }
};

export const clearSavedGame = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Failed to clear game state:', e);
  }
};

export const loadPreference = (key: string): string | null => {
  try { return localStorage.getItem(`ronda_${key}`); } catch { return null; }
};

export const savePreference = (key: string, value: string) => {
  try { localStorage.setItem(`ronda_${key}`, value); } catch { /* stockage indisponible */ }
};

export const loadPlayerCount = (): number => {
  const saved = Number(loadPreference('playerCount'));
  return [2, 3, 4].includes(saved) ? saved : 2;
};
