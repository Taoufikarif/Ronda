import React, { useState } from 'react';
import { Theme, themes } from '../themes';
import { CARD_SETS, CardSetId, cardFileUrl } from '../cardSets';
import { Lang, LANGUAGES, useText } from '../i18n';
import { isSoundOn, setSoundOn } from '../services/sound';
import { canVibrate, isVibrationOn, setVibrationOn } from '../platform/haptics';
import Modal from './Modal';

interface SettingsModalProps {
  onClose: () => void;
  currentTheme: Theme;
  onThemeChange: (theme: Theme) => void;
  cardSet: CardSetId;
  onCardSetChange: (set: CardSetId) => void;
  onLangChange: (lang: Lang) => void;
}

const heading = 'mb-2 mt-5 text-base font-bold text-[var(--color-text-secondary)] first:mt-0';

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, currentTheme, onThemeChange, cardSet, onCardSetChange, onLangChange }) => {
  const { t, lang } = useText();
  const [sound, setSound] = useState(isSoundOn);
  const changeSound = (on: boolean) => { setSoundOn(on); setSound(on); };
  const [vibration, setVibration] = useState(isVibrationOn);
  const changeVibration = (on: boolean) => { setVibrationOn(on); setVibration(on); };
  return (
    <Modal title={t('settings')} onClose={onClose}>
      <h3 className={heading}>{t('sound')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map(on => (
          <button key={String(on)} data-sound={on ? 'on' : 'off'} aria-pressed={sound === on} onClick={() => changeSound(on)} className="choice" style={{ minHeight: 44 }}>{t(on ? 'soundOn' : 'soundOff')}</button>
        ))}
      </div>

      {canVibrate() && (
        <>
          <h3 className={heading}>{t('vibration')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map(on => (
              <button key={String(on)} data-vibration={on ? 'on' : 'off'} aria-pressed={vibration === on} onClick={() => changeVibration(on)} className="choice" style={{ minHeight: 44 }}>{t(on ? 'soundOn' : 'soundOff')}</button>
            ))}
          </div>
        </>
      )}

      <h3 className={heading}>{t('ambience')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {themes.map(theme => (
          <button key={theme.id} aria-pressed={theme.id === currentTheme.id} onClick={() => onThemeChange(theme)} className="choice">
            <span className="block rounded-lg p-2" style={{ background: `${theme.colors.background} ${theme.wall}`, backgroundSize: '36px' }}>
              <span className="block h-14" style={{ border: '14px solid transparent', borderImage: `${theme.border} 40 / 14px round`, background: `${theme.colors.felt} padding-box` }} />
            </span>
            <span className="mt-1 block">{theme.name[lang]}</span>
          </button>
        ))}
      </div>

      <h3 className={heading}>{t('cards')}</h3>
      <div className="grid grid-cols-3 gap-2">
        {CARD_SETS.map(set => (
          <button key={set.id} aria-pressed={cardSet === set.id} onClick={() => onCardSetChange(set.id)} className="choice">
            <img src={cardFileUrl(set.id, 'copas_12')} alt="" className="aspect-[2/3] w-full rounded-md object-cover" />
            <span className="mt-1 block leading-tight">{set.name[lang]}</span>
          </button>
        ))}
      </div>

      <h3 className={heading}>{t('language')}</h3>
      <div className="grid grid-cols-3 gap-2">
        {LANGUAGES.map(l => (
          <button key={l.id} lang={l.id} aria-pressed={lang === l.id} onClick={() => onLangChange(l.id)} className="choice" style={{ minHeight: 44 }}>{l.name}</button>
        ))}
      </div>
    </Modal>
  );
};

export default SettingsModal;
