import { useEffect, useState } from 'react';
import {
  createBookingAgency, deleteBookingAgency,
  fetchBookingAgencies, isAuthRedirectError, logout,
  updateBookingAgency,
} from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { useCrudFeedback } from '../useCrudFeedback.js';
import { RoomsSection } from './RoomsSection.jsx';

function sortByOrderThen(items, keyFn) {
  return [...items].sort((l, r) => {
    const lo = l.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const ro = r.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (lo !== ro) return lo - ro;
    return String(keyFn(l)).localeCompare(String(keyFn(r)));
  });
}

const emptyAgency = () => ({ id: null, name: '', active: true, displayOrder: '' });

export function BookingOptionsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { error, notice, setNotice, showError, clearFeedback } = useCrudFeedback();

  const [agencies, setAgencies] = useState([]);
  const [agencyForm, setAgencyForm] = useState(emptyAgency());
  const [confirmDeleteAgency, setConfirmDeleteAgency] = useState(null);

  const [section, setSection] = useState('agencies');
  const editingAgency = agencyForm.id != null;

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  useEffect(() => {
    if (userLoading) return undefined;
    if (!isAdmin) { setLoading(false); return undefined; }
    let active = true;
    fetchBookingAgencies()
      .then((a) => {
        if (!active) return;
        setAgencies(sortByOrderThen(a, (x) => x.name ?? ''));
      })
      .catch((e) => { if (active && !isAuthRedirectError(e)) showError(t('Could not load booking options: {error}', { error: e.message })); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, userLoading, isAdmin]);

  function parseOrder(value) {
    if (value === '' || value == null) return null;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) return 'invalid';
    return n;
  }

  async function submitAgency(event) {
    event.preventDefault(); clearFeedback();
    if (!agencyForm.name.trim()) { showError(t('Enter an agency name.')); return; }
    const displayOrder = parseOrder(agencyForm.displayOrder);
    if (displayOrder === 'invalid') { showError(t('Display order must be a positive number.')); return; }
    setBusy(true);
    try {
      if (editingAgency) {
        const saved = await updateBookingAgency(agencyForm.id, { name: agencyForm.name.trim(), active: Boolean(agencyForm.active), displayOrder });
        setAgencies((cur) => sortByOrderThen(cur.map((x) => x.id === saved.id ? saved : x), (x) => x.name ?? ''));
        setNotice(t('Agency updated.'));
      } else {
        const saved = await createBookingAgency({ name: agencyForm.name.trim(), displayOrder });
        setAgencies((cur) => sortByOrderThen([...cur, saved], (x) => x.name ?? ''));
        setNotice(t('Agency added.'));
      }
      setAgencyForm(emptyAgency());
    } catch (e) { showError(t('Could not save agency: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  async function confirmDeleteAgencyAction() {
    const item = confirmDeleteAgency; if (!item) return;
    setConfirmDeleteAgency(null); setBusy(true); clearFeedback();
    try {
      await deleteBookingAgency(item.id);
      setAgencies((cur) => cur.filter((x) => x.id !== item.id));
      if (agencyForm.id === item.id) setAgencyForm(emptyAgency());
      setNotice(t('Agency deleted.'));
    } catch (e) { showError(t('Could not delete agency: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  async function handleLogout() {
    clearFeedback();
    try { await logout(); } catch (e) { showError(t('Could not sign out: {error}', { error: e.message })); }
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
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

      <div className="toolbar" aria-label={t('Options sections')} style={{ marginBottom: '1rem' }}>
        {[{ id: 'agencies', label: t('Agencies') }, { id: 'rooms', label: t('Rooms') }].map((item) => (
          <button key={item.id} type="button" className={`button ${section === item.id ? 'button-primary' : 'button-muted'}`} onClick={() => setSection(item.id)} aria-pressed={section === item.id}>
            {item.label}
          </button>
        ))}
      </div>

      {section === 'agencies' && <section className="panel" aria-label={t('Agencies')}>
        <div className="panel-heading"><div><h2>{editingAgency ? t('Edit agency') : t('Agencies')}</h2></div></div>
        <form className="form-grid" onSubmit={submitAgency}>
          <label className="field"><span>{t('Agency name *')}</span><input required maxLength="80" value={agencyForm.name} onChange={(e) => setAgencyForm((c) => ({ ...c, name: e.target.value }))} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" min="1" step="1" value={agencyForm.displayOrder} onChange={(e) => setAgencyForm((c) => ({ ...c, displayOrder: e.target.value }))} /></label>
          {editingAgency && <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={Boolean(agencyForm.active)} onChange={(e) => setAgencyForm((c) => ({ ...c, active: e.target.checked }))} /></label>}
          <div className="form-actions field-full">
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? t('Saving…') : editingAgency ? t('Save agency') : t('Add')}</button>
            {editingAgency && <button type="button" className="button button-muted" onClick={() => { setAgencyForm(emptyAgency()); clearFeedback(); }} disabled={busy}>{t('Cancel')}</button>}
          </div>
        </form>
        {loading ? <p className="feedback" role="status" style={{ marginTop: '1rem' }}>{t('Loading booking options…')}</p> : (
          <div className="report-table-wrap" role="region" aria-label={t('Agencies')} tabIndex="0" style={{ marginTop: '1rem' }}>
            <table className="report-table">
              <thead><tr><th>{t('Actions')}</th><th>{t('Order')}</th><th>{t('Name')}</th><th>{t('Active')}</th></tr></thead>
              <tbody>
                {agencies.map((item) => (
                  <tr key={item.id}>
                    <td><div className="form-actions" style={{ gap: '0.5rem' }}>
                      <button type="button" className="button button-muted" onClick={() => { clearFeedback(); setAgencyForm({ id: item.id, name: item.name ?? '', active: item.active !== false, displayOrder: item.displayOrder == null ? '' : String(item.displayOrder) }); }} disabled={busy}>{t('Edit')}</button>
                      <button type="button" className="button button-muted" onClick={() => { clearFeedback(); setConfirmDeleteAgency(item); }} disabled={busy}>{t('Delete')}</button>
                    </div></td>
                    <td>{item.displayOrder ?? '—'}</td><td>{item.name}</td><td>{item.active ? t('Yes') : t('No')}</td>
                  </tr>
                ))}
                {agencies.length === 0 && <tr><td colSpan="4" className="report-empty-row">{t('No agencies have been added.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {section === 'rooms' && <RoomsSection allowedResourceTypes={allowedResourceTypes} />}

      <ConfirmDialog title={t('Delete agency')} message={confirmDeleteAgency ? t('Delete agency {name}? This is only possible when it is not used by bookings.', { name: confirmDeleteAgency.name }) : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={confirmDeleteAgencyAction} onCancel={() => setConfirmDeleteAgency(null)} />
    </main>
  );
}
