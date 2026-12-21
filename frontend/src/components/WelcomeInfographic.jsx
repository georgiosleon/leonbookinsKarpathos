import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n.jsx';

const STORAGE_PREFIX = 'assetflow.welcome.v2';

export function WelcomeInfographic({ userKey }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const cards = [
    { icon: '📅', title: t('Bookings'), text: t('Create and manage reservations, dates, guests, and payments.') },
    { icon: '🗓️', title: t('Dashboard'), text: t('See today’s arrivals, departures, stayovers, and housekeeping.') },
    { icon: '📊', title: t('Reports'), text: t('View booking, profit, and compliance reports and export PDFs.') },
    { icon: '💸', title: t('Expenses'), text: t('Track costs by property and link them to bookings.') },
    { icon: '⚙️', title: t('Options'), text: t('Manage rooms, agencies, guest counts, and categories.') },
    { icon: '👥', title: t('Users'), text: t('Admin can manage roles, access, and passwords.') },
  ];

  const storageKey = userKey ? `${STORAGE_PREFIX}.${userKey}` : null;

  useEffect(() => {
    if (!storageKey) {
      setOpen(false);
      return;
    }
    try {
      if (!window.localStorage.getItem(storageKey)) setOpen(true);
      else setOpen(false);
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  function close() {
    try {
      if (storageKey) {
        if (dontShowAgain) window.localStorage.setItem(storageKey, 'seen');
        else window.localStorage.removeItem(storageKey);
      }
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  }

  if (!open || !storageKey) return null;

  return (
    <div className="welcome-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section className="welcome-dialog" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <div className="welcome-header">
          <p className="eyebrow">AssetFlow</p>
          <h2 id="welcome-title">{t('Welcome to AssetFlow 👋')}</h2>
          <p className="welcome-subtitle">{t('Simple booking & operations overview — everything in one place.')}</p>
        </div>

        <div className="welcome-grid" aria-label={t('Main features')}>
          {cards.map((card) => (
            <div key={card.title} className="welcome-card">
              <div className="welcome-card-icon" aria-hidden="true">{card.icon}</div>
              <div>
                <h3 className="welcome-card-title">{card.title}</h3>
                <p className="welcome-card-text">{card.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="welcome-steps" aria-label={t('Quick start')}>
          <p className="welcome-steps-title">{t('🚀 Quick start')}</p>
          <ol className="welcome-steps-list">
            <li>{t('📅 Create or select a booking on the timeline.')}</li>
            <li>{t('💾 Save updates and track balances.')}</li>
            <li>{t('📊 Use Reports and Expenses for business overview.')}</li>
          </ol>
        </div>

        <div className="welcome-actions">
          <label className="welcome-dont-show">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
            <span>{t("Don't show again")}</span>
          </label>
          <button type="button" className="button button-primary" onClick={close}>{t('Got it')}</button>
        </div>
      </section>
    </div>
  );
}
