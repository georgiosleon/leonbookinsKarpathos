import { useEffect, useState } from 'react';
import { LanguageSelector } from './LanguageSelector.jsx';
import { ThemeSelector } from './ThemeSelector.jsx';
import { AppSupportActions } from './AppSupportActions.jsx';
import { GuidedHelpAssistant } from './GuidedHelpAssistant.jsx';
import { useLanguage } from '../i18n.jsx';

const TYPE_NAV = {
  rooms: { emoji: '📋', labelKey: 'Resources' },
};

function buildNavItems(allowedResourceTypes) {
  const typeItems = allowedResourceTypes.map((type) => {
    const meta = TYPE_NAV[type] || { emoji: '📦', labelKey: type.charAt(0).toUpperCase() + type.slice(1) };
    return { key: type, emoji: meta.emoji, labelKey: meta.labelKey, href: () => `/?type=${type}`, resourceType: type };
  });
  return [
    { key: 'dashboard', emoji: '🗓️', labelKey: 'Dashboard', href: (modeId) => `/?type=${modeId || allowedResourceTypes[0] || 'rooms'}&page=dashboard` },
    ...typeItems,
    { key: 'reports', emoji: '📊', labelKey: 'Reports', href: (modeId) => `/?type=${modeId || allowedResourceTypes[0] || 'rooms'}&page=reports`, reportsAccess: true },
    { key: 'expenses', emoji: '💸', labelKey: 'Expenses', href: () => '/?page=expenses', adminOnly: true },
    { key: 'booking-options', emoji: '⚙️', labelKey: 'Options', href: () => '/?page=booking-options', adminOnly: true },
    { key: 'autofill-rules', emoji: '✨', labelKey: 'Autofill rules', href: () => '/?page=autofill-rules', adminOnly: true },
    { key: 'users', emoji: '👥', labelKey: 'Manage users', href: () => '/?page=users', adminOnly: true },
  ];
}

function formatHeaderDate(date, locale) {
  return date.toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

function formatClock(date, locale) {
  return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
}

export function AppHeader({
  currentPage,
  modeId = 'rooms',
  isAdmin = false,
  canAccessReports = isAdmin,
  currentUser = null,
  onLogout,
  extraControls = null,
  currentDate = null,
  clock = null,
  allowedResourceTypes = ['rooms'],
}) {
  const { locale, t } = useLanguage();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timerId = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const resolvedCurrentDate = currentDate ?? formatHeaderDate(now, locale);
  const resolvedClock = clock ?? formatClock(now, locale);
  const navItems = buildNavItems(allowedResourceTypes)
    .filter((item) => (!item.adminOnly || isAdmin) && (!item.reportsAccess || canAccessReports));

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = Number(event.key);
      if (!Number.isInteger(index) || index < 1 || index > navItems.length) return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      event.preventDefault();
      const item = navItems[index - 1];
      if (item) window.location.assign(item.href(modeId));
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [navItems, modeId]);

  return (
    <header className="app-header app-header-command-bar">
      <div className="app-header-top">
        <div>
          <div className="app-brand-row">
            <p className="eyebrow">{t('AssetFlow')}</p>
            <AppSupportActions showDiagnostics={false} className="app-brand-version" />
            <time className="header-date"><span aria-hidden="true">📅 </span>{resolvedCurrentDate}</time>
            <time className="header-clock"><span aria-hidden="true">🕒 </span>{resolvedClock}</time>
          </div>
        </div>
        <div className="app-header-top-meta">
          {extraControls}
          <GuidedHelpAssistant currentPage={currentPage} />
          <ThemeSelector />
          <LanguageSelector />
          <button type="button" className="button button-muted" onClick={onLogout} title={currentUser ? `${currentUser.username} (${t(currentUser.role)})` : t('Sign out')}>
            <span aria-hidden="true">🚪 </span>{currentUser ? `${t('Sign out')} (${currentUser.username} · ${t(currentUser.role)})` : t('Sign out')}
          </button>
        </div>
      </div>

      <div className="app-command-bar" role="navigation" aria-label={t('Main navigation')}>
        <nav className="app-nav-tabs">
          {navItems.map((item, index) => {
            const current = item.key === currentPage;
            const shortcut = `Alt+${index + 1}`;
            return (
              <a
                key={item.key}
                href={item.href(modeId)}
                className={`app-nav-tab${current ? ' is-current' : ''}`}
                aria-current={current ? 'page' : undefined}
                title={shortcut}
              >
                <span aria-hidden="true" className="app-nav-emoji">{item.emoji}</span>
                <span>{t(item.labelKey)}</span>
                <small className="app-nav-shortcut" aria-hidden="true">{shortcut}</small>
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
