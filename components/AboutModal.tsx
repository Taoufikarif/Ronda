import React from 'react';
import { version } from '../package.json';
import { useText } from '../i18n';
import Modal from './Modal';

const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useText();
  return (
    <Modal title={t('about')} onClose={onClose}>
      <div className="space-y-3">
        <p>{t('aboutText')}</p>
        <p className="font-bold text-[var(--color-accent)]">{t('aboutBy', { version })}</p>
        <p className="text-sm text-[var(--color-text-secondary)]">
          {t('credits')}{' '}
          <a className="underline" href="https://github.com/estevedelacebo/Botifarra_cards">{t('creditsLink')}</a>{' · '}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">{t('licenseLink')}</a>
        </p>
      </div>
    </Modal>
  );
};

export default AboutModal;
