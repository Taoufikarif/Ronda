import React from 'react';
import { Difficulty } from '../types';
import { useText } from '../i18n';
import Modal from './Modal';

interface DifficultyModalProps {
  onClose: () => void;
  currentDifficulty: Difficulty;
  onDifficultyChange: (difficulty: Difficulty) => void;
}

const LEVELS = [Difficulty.Easy, Difficulty.Medium, Difficulty.Hard];

const DifficultyModal: React.FC<DifficultyModalProps> = ({ onClose, currentDifficulty, onDifficultyChange }) => {
  const { t } = useText();
  return (
    <Modal title={t('level')} onClose={onClose}>
      <div className="grid gap-2">
        {LEVELS.map(level => (
          <button key={level} aria-pressed={level === currentDifficulty} onClick={() => { onDifficultyChange(level); onClose(); }} className="choice !p-3 !text-start">
            <span className="block text-lg">{t(`level${level}`)}</span>
            <span className="block font-normal text-[var(--color-text-secondary)]">{t(`level${level}Info`)}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
};

export default DifficultyModal;
