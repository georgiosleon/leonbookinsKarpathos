import { useEffect, useState } from 'react';
import { createResource, deleteResource, fetchResources, isAuthRedirectError, logout, updateResource } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { useCrudFeedback } from '../useCrudFeedback.js';

function sortResources(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}

function emptyForm() {
  return { id: null, name: '', rentalTaxPerNight: '0', active: true, notes: '', displayOrder: '' };
}

export function RoomsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const [resources, setResources] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { error, notice, setNotice, showError, clearFeedback } = useCrudFeedback();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isEditing = form.id != null;

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  useEffect(() => {
    if (userLoading) return undefined;
    if (!isAdmin) { setLoading(false); return undefined; }
    let active = true;
    fetchResources()
      .then((data) => { if (active) setResources(sortResources(data)); })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load resources: {error}', { error: requestError.message }));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, userLoading, isAdmin]);

  function resetForm() {
    setForm(emptyForm());
    clearFeedback();
  }

  function startEdit(resource) {
    clearFeedback();
    setForm({
      id: resource.id,
      name: resource.name ?? '',
      rentalTaxPerNight: resource.rentalTaxPerNight == null ? '0' : String(resource.rentalTaxPerNight),
      active: resource.active !== false,
      notes: resource.notes ?? '',
      displayOrder: resource.displayOrder == null ? '' : String(resource.displayOrder),
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFeedback();
    if (!form.name.trim()) { showError(t('Enter a resource name.')); return; }
    const parsedOrder = form.displayOrder === '' ? null : Number(form.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) {
      showError(t('Display order must be a positive number.'));
      return;
    }
    setBusy(true);
    try {
      if (isEditing) {
        const updated = await updateResource(form.id, {
          name: form.name.trim(),
          rentalTaxPerNight: form.rentalTaxPerNight === '' ? 0 : Number(form.rentalTaxPerNight),
          active: Boolean(form.active),
          notes: (form.notes ?? '').trim(),
          displayOrder: parsedOrder,
        });
        setResources((current) => sortResources(current.map((item) => (item.id === form.id ? updated : item))));
        setNotice(t('Resource updated.'));
      } else {
        const created = await createResource({
          type: 'rooms',
          name: form.name.trim(),
          rentalTaxPerNight: form.rentalTaxPerNight === '' ? 0 : Number(form.rentalTaxPerNight),
          notes: (form.notes ?? '').trim(),
        });
        setResources((current) => sortResources([...current, created]));
        setNotice(t('Resource added.'));
      }
      setForm(emptyForm());
    } catch (requestError) {
      showError(t(isEditing ? 'Could not update resource: {error}' : 'Could not add resource: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  function handleDelete(resource) {
    clearFeedback();
    setConfirmDelete(resource);
  }

  async function confirmDeleteResource() {
    const resource = confirmDelete;
    if (!resource) return;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteResource(resource.id);
      setResources((current) => current.filter((item) => item.id !== resource.id));
      if (form.id === resource.id) setForm(emptyForm());
      setNotice(t('Resource deleted.'));
    } catch (requestError) {
      showError(t('Could not delete resource: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  async function handleLogout() {
    clearFeedback();
    try { await logout(); } catch (requestError) { showError(t('Could not sign out: {error}', { error: requestError.message })); }
  }

  if (userLoading) return <main className="app-shell"><p className="feedback" role="status">{t('Loading resources…')}</p></main>;
  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader title={t('Manage resources')} currentPage="resources" isAdmin={false} canAccessReports={false} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader title={t('Manage resources')} currentPage="resources" isAdmin={isAdmin} canAccessReports={isAdmin} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />

      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

      <section className="panel" aria-label={isEditing ? t('Edit resource') : t('Add resource')}>
        <div className="panel-heading">
          <div><h2>{isEditing ? t('Edit resource') : t('Add resource')}</h2></div>
        </div>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            <span>{t('Resource name *')}</span>
            <input required maxLength="80" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
          </label>
          <label className="field">
            <span>{t('Rental tax per night (€)')}</span>
            <input type="number" min="0" step="0.01" value={form.rentalTaxPerNight} onChange={(e) => setForm((c) => ({ ...c, rentalTaxPerNight: e.target.value }))} />
          </label>
          <label className="field">
            <span>{t('Display order')}</span>
            <input type="number" min="1" step="1" value={form.displayOrder} onChange={(e) => setForm((c) => ({ ...c, displayOrder: e.target.value }))} />
          </label>
          {isEditing && (
            <label className="field">
              <span>{t('Active')}</span>
              <input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm((c) => ({ ...c, active: e.target.checked }))} />
            </label>
          )}
          <label className="field field-full">
            <span>{t('Notes')}</span>
            <textarea rows="4" maxLength="2000" value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} placeholder={t('Notes')} />
          </label>
          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? t('Saving…') : isEditing ? t('Save resource') : t('Add resource')}
            </button>
            {isEditing && <button type="button" className="button button-muted" onClick={resetForm} disabled={busy}>{t('Cancel')}</button>}
          </div>
        </form>
      </section>

      <section className="panel" aria-label={t('Resources')}>
        {loading ? <p className="feedback" role="status">{t('Loading resources…')}</p> : (
          <div className="report-table-wrap" role="region" aria-label={t('Resources')} tabIndex="0">
            <table className="report-table">
              <thead>
                <tr>
                  <th>{t('Order')}</th>
                  <th>{t('Resource name')}</th>
                  <th>{t('Rental tax per night (€)')}</th>
                  <th>{t('Notes')}</th>
                  <th>{t('Active')}</th>
                  <th>{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {resources.map((resource) => (
                  <tr key={resource.id}>
                    <td>{resource.displayOrder ?? '—'}</td>
                    <td>{resource.name}</td>
                    <td>{Number(resource.rentalTaxPerNight ?? 0).toFixed(2)}</td>
                    <td>{resource.notes ? <div className="notes-display">{resource.notes}</div> : '—'}</td>
                    <td>{resource.active ? t('Yes') : t('No')}</td>
                    <td>
                      <div className="form-actions" style={{ gap: '0.5rem' }}>
                        <button type="button" className="button button-muted" onClick={() => startEdit(resource)} disabled={busy}>{t('Edit')}</button>
                        <button type="button" className="button button-muted" onClick={() => handleDelete(resource)} disabled={busy}>{t('Delete')}</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {resources.length === 0 && <tr><td colSpan="6" className="report-empty-row">{t('No resources have been added.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        title={t('Delete room')}
        message={confirmDelete ? t('Delete room {name}? This is only possible when it is not used by bookings.', { name: confirmDelete.name }) : ''}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        onConfirm={confirmDeleteResource}
        onCancel={() => setConfirmDelete(null)}
      />
    </main>
  );
}
