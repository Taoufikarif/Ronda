import React from 'react';
import { useText } from '../i18n';
import Modal from './Modal';

const InstallPromptModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useText();
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <Modal title={t('install')} onClose={onClose}>
      <p>{t('installInfo')}</p>
      <ol className="my-4 list-decimal space-y-2 rounded-xl bg-black/25 py-4 ps-9 pe-4 font-bold">
        <li>{t(isIos ? 'installIos1' : 'installAndroid1')}</li>
        <li>{t(isIos ? 'installIos2' : 'installAndroid2')}</li>
      </ol>
      <button onClick={onClose} className="btn btn-main w-full">{t('later')}</button>
    </Modal>
  );
};

export default InstallPromptModal;
