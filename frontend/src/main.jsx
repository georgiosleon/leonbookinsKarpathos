import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BookingPage } from './components/BookingPage.jsx';
import { LicenseGate } from './components/LicenseGate.jsx';
import { fetchLicenseStatus, isAuthRedirectError } from './bookingApi.js';
import { getInitialTheme } from './theme.js';
import { LanguageProvider, useLanguage } from './i18n.jsx';
import { useCurrentUser } from './useCurrentUser.js';

const ReportsPage = lazy(() => import('./components/ReportsPage.jsx').then((m) => ({ default: m.ReportsPage })));
const ResourcesPage = lazy(() => import('./components/ResourcesPage.jsx').then((m) => ({ default: m.ResourcesPage })));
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
  if (page === 'reports') return ReportsPage;
  if (page === 'resources') return ResourcesPage;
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

function LicenseTypeGuard({ allowedResourceTypes, location, setLocation }) {
  useEffect(() => {
    if (location.page !== '' && location.page !== 'reports') return;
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
  const [licenseStatus, setLicenseStatus] = useState(null);
  const [licenseLoading, setLicenseLoading] = useState(true);
  const { currentUser, loading: userLoading } = useCurrentUser();

  useEffect(() => {
    let active = true;
    fetchLicenseStatus()
      .then((status) => {
        if (active) setLicenseStatus(status);
      })
      .catch((error) => {
        if (active && !isAuthRedirectError(error)) setLicenseStatus({ activated: false });
      })
      .finally(() => {
        if (active) setLicenseLoading(false);
      });
    return () => { active = false; };
  }, []);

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

  if (licenseLoading || userLoading) {
    return (
      <LanguageProvider>
        <LoadingFallback />
      </LanguageProvider>
    );
  }

  if (!licenseStatus?.activated) {
    return (
      <LanguageProvider>
        <LicenseGate currentUser={currentUser} onActivated={(status) => setLicenseStatus(status)} />
      </LanguageProvider>
    );
  }

  const allowedResourceTypes = Array.isArray(licenseStatus?.allowedResourceTypes) && licenseStatus.allowedResourceTypes.length
    ? licenseStatus.allowedResourceTypes
    : ['rooms'];

  const App = resolveApp(location.page);

  return (
    <LanguageProvider>
      <LicenseTypeGuard allowedResourceTypes={allowedResourceTypes} location={location} setLocation={setLocation} />
      <Suspense fallback={<LoadingFallback />}>
        <App key={window.location.search || 'default'} allowedResourceTypes={allowedResourceTypes} />
      </Suspense>
    </LanguageProvider>
  );
}

document.documentElement.dataset.theme = getInitialTheme();

createRoot(rootElement).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>,
);
