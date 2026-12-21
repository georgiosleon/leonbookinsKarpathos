import { useEffect } from 'react';
import { logout } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { ExpensesSection } from './ExpensesSection.jsx';

export function ExpensesPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  async function handleLogout() {
    try { await logout(); } catch { /* ignore */ }
  }

  if (userLoading) {
    return <main className="app-shell"><p className="feedback" role="status">{t('Loading booking data…')}</p></main>;
  }

  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader currentPage="expenses" isAdmin={false} canAccessReports={false} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader currentPage="expenses" isAdmin={isAdmin} canAccessReports={isAdmin} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
      <PageHelp pageId="expenses" />
      <ExpensesSection />
    </main>
  );
}
