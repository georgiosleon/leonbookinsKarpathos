import { useEffect } from 'react';
import { useLanguage } from '../i18n.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { RoomsSection } from './RoomsSection.jsx';
import { logout, isAuthRedirectError } from '../bookingApi.js';
import { useState } from 'react';

export function BookingOptionsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [error, setError] = useState('');

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  async function handleLogout() {
    setError('');
    try { await logout(); } catch (e) { if (!isAuthRedirectError(e)) setError(t('Could not sign out: {error}', { error: e.message })); }
  }

  if (userLoading) return <main className="app-shell"><p className="feedback" role="status">{t('Loading booking options…')}</p></main>;
  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader currentPage="booking-options" isAdmin={false} canAccessReports={false} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader currentPage="booking-options" isAdmin={isAdmin} canAccessReports={isAdmin} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
      <PageHelp pageId="options" />
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      <RoomsSection allowedResourceTypes={allowedResourceTypes} />
    </main>
  );
}
