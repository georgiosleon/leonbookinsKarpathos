import { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n.jsx';

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  onConfirm,
  onCancel,
  open,
}) {
  const cancelRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  const { t } = useLanguage();
  onCancelRef.current = onCancel;

  const isOpen = open ?? Boolean(message);
  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    cancelRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancelRef.current?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className={`feedback-dialog feedback-dialog-${tone === 'danger' ? 'error' : 'warning'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-heading"
        aria-describedby="confirm-dialog-message"
      >
        <div className="feedback-dialog-heading">
          <h2 id="confirm-dialog-heading">{title || t('Confirm')}</h2>
        </div>
        <p id="confirm-dialog-message">{message}</p>
        <div className="form-actions" style={{ marginTop: '16px' }}>
          <button type="button" className={`button ${tone === 'danger' ? 'button-caution' : 'button-primary'}`} onClick={onConfirm}>
            {confirmLabel || t('Delete')}
          </button>
          <button ref={cancelRef} type="button" className="button button-muted" onClick={onCancel}>
            {cancelLabel || t('Cancel')}
          </button>
        </div>
      </section>
    </div>
  );
}
