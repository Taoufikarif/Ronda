import React, { useEffect } from 'react';
import { useText } from '../i18n';

interface ModalProps {
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({ title, onClose, children }) => {
  const { t, dir } = useText();

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/65 p-4" onClick={onClose}>
      <div dir={dir} role="dialog" aria-modal="true" aria-label={title} className="panel rise flex max-h-[90dvh] w-full max-w-md flex-col rounded-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 className="display text-2xl text-[var(--color-accent)]">{title}</h2>
          {onClose && (
            <button onClick={onClose} aria-label={t('close')} className="-me-2 grid h-11 w-11 place-items-center text-3xl leading-none">&times;</button>
          )}
        </div>
        <div className="overflow-y-auto px-5 pb-5 pt-3">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
