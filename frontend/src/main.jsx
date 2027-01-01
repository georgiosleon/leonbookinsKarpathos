import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BookingPage } from './components/BookingPage.jsx';
import { LanguageProvider, useLanguage } from './i18n.jsx';
import { useCurrentUser } from './useCurrentUser.js';
import { WelcomeInfographic } from './components/WelcomeInfographic.jsx';
import { applyTheme, getStoredTheme } from './theme.js';
import { fetchOptions, isAuthRedirectError } from './bookingApi.js';
import { OptionsProvider, emptyOptions } from './optionsContext.jsx';

applyTheme(getStoredTheme());

const DashboardPage = lazy(() => import('./components/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage })));
const ReportsPage = lazy(() => import('./components/ReportsPage.jsx').then((m) => ({ default: m.ReportsPage })));
const BookingOptionsPage = lazy(() => import('./components/BookingOptionsPage.jsx').then((m) => ({ default: m.BookingOptionsPage })));
const ExpensesPage = lazy(() => import('./components/ExpensesPage.jsx').then((m) => ({ default: m.ExpensesPage })));
const UserManagement = lazy(() => import('./components/admin/UserManagement.jsx').then((m) => ({ default: m.UserManagement })));

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Booking app root element was not found.');
}

function LoadingFallback() {
  const { t } = useLanguage();
  return <main className="app-shell"><p className="feedback" role="status">{t('Loading...')}</p></main>;
}

function pageFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return {
    page: params.get('page') ?? '',
    type: params.get('type') ?? '',
    search: window.location.search,
  };
}

function resolveApp(page) {
  if (page === 'dashboard') return DashboardPage;
  if (page === 'reports') return ReportsPage;
  if (page === 'resources' || page === 'customer-types' || page === 'booking-options') return BookingOptionsPage;
  if (page === 'expenses') return ExpensesPage;
  if (page === 'users') return UserManagement;
  return BookingPage;
}

function shouldHandleClientNavigation(event) {
  if (event.defaultPrevented) return false;
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const anchor = event.target.closest('a[href]');
  if (!anchor) return false;
  if (anchor.target && anchor.target !== '_self') return false;
  if (anchor.hasAttribute('download')) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  if (url.pathname !== window.location.pathname) return false;
  return true;
}

function ResourceTypeGuard({ allowedResourceTypes, location, setLocation }) {
  useEffect(() => {
    if (location.page !== '' && location.page !== 'reports' && location.page !== 'dashboard') return;
    if (allowedResourceTypes.length === 0) return;
    const requestedType = location.type;
    const effectiveType = allowedResourceTypes.includes(requestedType) ? requestedType : allowedResourceTypes[0];
    if (requestedType === effectiveType) return;
    const params = new URLSearchParams(window.location.search);
    params.set('type', effectiveType);
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
    setLocation({ page: params.get('page') ?? '', type: params.get('type') ?? '', search: window.location.search });
  }, [allowedResourceTypes, location, setLocation]);
  return null;
}

function AppRouter() {
  const [location, setLocation] = useState(pageFromLocation);
  const { currentUser, loading: userLoading } = useCurrentUser();
  const [options, setOptions] = useState(emptyOptions);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');

  useEffect(() => {
    const onPopState = () => setLocation(pageFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onClick = (event) => {
      if (!shouldHandleClientNavigation(event)) return;
      const anchor = event.target.closest('a[href]');
      const url = new URL(anchor.href, window.location.href);
      const nextSearch = url.search;
      if (nextSearch === window.location.search) return;
      event.preventDefault();
      window.history.pushState({}, '', `${url.pathname}${nextSearch}${url.hash}`);
      setLocation(pageFromLocation());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    let active = true;
    fetchOptions()
      .then((data) => { if (active) setOptions(data); })
      .catch((error) => { if (active && !isAuthRedirectError(error)) setOptionsError(error.message); })
      .finally(() => { if (active) setOptionsLoading(false); });
    return () => { active = false; };
  }, []);

  if (userLoading || optionsLoading) {
    return (
      <LanguageProvider>
        <LoadingFallback />
      </LanguageProvider>
    );
  }

  const visibleResourceTypes = (options.assetTypes || [])
    .filter((t) => (options.assets || []).some((a) => a.type === t.id))
    .map((t) => t.id);

  if (optionsError) {
    return (
      <LanguageProvider>
        <main className="app-shell"><p className="feedback feedback-error" role="alert">{optionsError}</p></main>
      </LanguageProvider>
    );
  }

  const App = resolveApp(location.page);

  return (
    <LanguageProvider>
      <OptionsProvider options={options}>
        <ResourceTypeGuard allowedResourceTypes={visibleResourceTypes} location={location} setLocation={setLocation} />
        <Suspense fallback={<LoadingFallback />}>
          <App key={window.location.search || 'default'} allowedResourceTypes={visibleResourceTypes} />
        </Suspense>
      </OptionsProvider>
      <WelcomeInfographic userKey={currentUser?.username || null} />
    </LanguageProvider>
  );
}

createRoot(rootElement).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>,
);
