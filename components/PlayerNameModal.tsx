import React, { useState } from 'react';
import { loadPlayerCount, loadPreference, savePreference } from '../services/storage';
import { customAiName, defaultAiNames, useText } from '../i18n';
import Modal from './Modal';

interface PlayerNameModalProps {
  onStartGame: (playerName: string, aiNames: string[]) => void;
  onClose: () => void;
}

const field = 'mt-1 w-full rounded-xl border-2 border-[var(--color-accent-translucent)] bg-black/25 px-3 text-lg h-12';

const PlayerNameModal: React.FC<PlayerNameModalProps> = ({ onStartGame, onClose }) => {
  const { t, lang } = useText();
  const [playerCount, setPlayerCount] = useState(() => loadPlayerCount());
  const [playerName, setPlayerName] = useState(() => loadPreference('playerName') || t('me'));
  const [aiName, setAiName] = useState(() => customAiName(loadPreference('aiName')) || t('ai'));

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const player = playerName.trim() || t('me');
    const ai = aiName.trim() || t('ai');
    savePreference('playerName', player === t('me') ? '' : player);
    savePreference('aiName', ai === t('ai') ? '' : ai);
    savePreference('playerCount', String(playerCount));
    onStartGame(player, playerCount === 2 ? [ai] : defaultAiNames(lang, playerCount));
  };

  return (
    <Modal title={t('newGame')} onClose={onClose}>
      <form onSubmit={handleStart} className="space-y-4">
        <fieldset>
          <legend className="mb-1 font-bold">{t('playerCount')}</legend>
          <div className="grid grid-cols-3 gap-2">
            {[2, 3, 4].map(n => (
              <button key={n} type="button" data-players={n} aria-pressed={n === playerCount} onClick={() => setPlayerCount(n)} className="choice display !text-2xl" style={{ minHeight: 52 }}>{n}</button>
            ))}
          </div>
          {playerCount > 2 && <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('playersInfo')}</p>}
        </fieldset>
        <label className="block font-bold">{t('yourName')}
          <input id="playerName" value={playerName} onChange={e => setPlayerName(e.target.value)} className={field} maxLength={14} autoComplete="off" />
        </label>
        {playerCount === 2 && (
        <label className="block font-bold">{t('aiName')}
          <input id="aiName" value={aiName} onChange={e => setAiName(e.target.value)} className={field} maxLength={14} autoComplete="off" />
        </label>
        )}
        <button type="submit" className="btn btn-main w-full text-lg">{t('start')}</button>
      </form>
    </Modal>
  );
};

export default PlayerNameModal;
