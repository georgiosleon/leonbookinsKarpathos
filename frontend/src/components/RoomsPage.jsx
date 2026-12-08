import { useEffect, useState } from 'react';
import { createResource, deleteResource, fetchResources, isAuthRedirectError, logout, updateResource } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function sortResources(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}

export function RoomsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const [resources, setResources] = useState([]);
  const [name, setName] = useState('');
  const [rentalTaxPerNight, setRentalTaxPerNight] = useState('0');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ name: '', rentalTaxPerNight: '0', active: true, notes: '', displayOrder: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  function showError(message) {
    setError(message);
  }

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (userLoading) return undefined;
    if (!isAdmin) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    fetchResources()
      .then((data) => {
        if (active) setResources(sortResources(data));
      })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load resources: {error}', { error: requestError.message }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [t, userLoading, isAdmin]);

  async function handleSubmit(event) {
    event.preventDefault();
    showError('');
    setNotice('');
    if (!name.trim()) {
      showError(t('Enter a resource name.'));
      return;
    }

    setBusy(true);
    try {
      const resource = await createResource({
        type: 'rooms',
        name: name.trim(),
        rentalTaxPerNight: rentalTaxPerNight === '' ? 0 : Number(rentalTaxPerNight),
        notes: notes.trim(),
      });
      setResources((current) => sortResources([...current, resource]));
      setName('');
      setRentalTaxPerNight('0');
      setNotes('');
      setNotice(t('Resource added.'));
    } catch (requestError) {
      showError(t('Could not add resource: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  function startEdit(resource) {
    showError('');
    setNotice('');
    setEditingId(resource.id);
    setDraft({
      name: resource.name ?? '',
      rentalTaxPerNight: resource.rentalTaxPerNight == null ? '0' : String(resource.rentalTaxPerNight),
      active: resource.active !== false,
      notes: resource.notes ?? '',
      displayOrder: resource.displayOrder == null ? '' : String(resource.displayOrder),
    });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function handleSaveEdit(resource) {
    showError('');
    setNotice('');
    if (!draft.name.trim()) {
      showError(t('Enter a resource name.'));
      return;
    }
    const parsedOrder = draft.displayOrder === '' ? null : Number(draft.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) {
      showError(t('Display order must be a positive number.'));
      return;
    }
    setBusy(true);
    try {
      const updated = await updateResource(resource.id, {
        name: draft.name.trim(),
        rentalTaxPerNight: draft.rentalTaxPerNight === '' ? 0 : Number(draft.rentalTaxPerNight),
        active: Boolean(draft.active),
        notes: (draft.notes ?? '').trim(),
        displayOrder: parsedOrder,
      });
      setResources((current) => sortResources(
        current.map((item) => (item.id === resource.id ? updated : item)),
      ));
      setEditingId(null);
      setNotice(t('Resource updated.'));
    } catch (requestError) {
      showError(t('Could not update resource: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  function handleDelete(resource) {
    showError('');
    setNotice('');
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
      if (editingId === resource.id) setEditingId(null);
      setNotice(t('Resource deleted.'));
    } catch (requestError) {
      showError(t('Could not delete resource: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    showError('');
    try {
      await logout();
    } catch (requestError) {
      showError(t('Could not sign out: {error}', { error: requestError.message }));
    }
  }

  if (userLoading) {
    return (
      <main className="app-shell">
        <p className="feedback" role="status">{t('Loading resources…')}</p>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader
          title={t('Manage resources')}
          currentPage="resources"
          isAdmin={false}
          canAccessReports={false}
          onLogout={handleLogout}
          allowedResourceTypes={allowedResourceTypes}
        />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader
        title={t('Manage resources')}
        currentPage="resources"
        isAdmin={isAdmin}
        canAccessReports={isAdmin}
        onLogout={handleLogout}
        allowedResourceTypes={allowedResourceTypes}
      />

      <section className="panel" aria-label={t('Resources')}>
        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
        {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            <span>{t('Resource name *')}</span>
            <input required maxLength="80" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="field field-full">
            <span>{t('Notes')}</span>
            <textarea rows="4" maxLength="2000" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t('Notes')} />
          </label>
          <label className="field">
            <span>{t('Rental tax per night (€)')}</span>
            <input type="number" min="0" step="0.01" value={rentalTaxPerNight} onChange={(event) => setRentalTaxPerNight(event.target.value)} />
          </label>
          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? t('Saving…') : t('Add resource')}
            </button>
          </div>
        </form>
      </section>

      <section className="panel" aria-label={t('Resources')}>
        {loading
          ? <p className="feedback" role="status">{t('Loading resources…')}</p>
          : (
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
                  {resources.map((resource) => {
                    const editing = editingId === resource.id;
                    return (
                      <tr key={resource.id}>
                        <td>
                          {editing ? (
                            <input type="number" min="1" step="1" value={draft.displayOrder} onChange={(event) => setDraft((d) => ({ ...d, displayOrder: event.target.value }))} style={{ width: '5rem' }} />
                          ) : (resource.displayOrder ?? '—')}
                        </td>
                        <td>
                          {editing ? (
                            <input value={draft.name} maxLength="80" onChange={(event) => setDraft((d) => ({ ...d, name: event.target.value }))} />
                          ) : resource.name}
                        </td>
                        <td>
                          {editing ? (
                            <input type="number" min="0" step="0.01" value={draft.rentalTaxPerNight} onChange={(event) => setDraft((d) => ({ ...d, rentalTaxPerNight: event.target.value }))} />
                          ) : Number(resource.rentalTaxPerNight ?? 0).toFixed(2)}
                        </td>
                        <td>
                          {editing ? (
                            <textarea rows="3" maxLength="2000" value={draft.notes} onChange={(event) => setDraft((d) => ({ ...d, notes: event.target.value }))} placeholder={t('Notes')} />
                          ) : (resource.notes ? <div className="notes-display">{resource.notes}</div> : '—')}
                        </td>
                        <td>
                          {editing ? (
                            <input type="checkbox" checked={Boolean(draft.active)} onChange={(event) => setDraft((d) => ({ ...d, active: event.target.checked }))} />
                          ) : (resource.active ? t('Yes') : t('No'))}
                        </td>
                        <td>
                          {editing ? (
                            <div className="form-actions" style={{ gap: '0.5rem' }}>
                              <button type="button" className="button button-primary" disabled={busy} onClick={() => handleSaveEdit(resource)}>{t('Save')}</button>
                              <button type="button" className="button button-muted" disabled={busy} onClick={cancelEdit}>{t('Cancel')}</button>
                            </div>
                          ) : (
                            <div className="form-actions" style={{ gap: '0.5rem' }}>
                              <button type="button" className="button button-muted" onClick={() => startEdit(resource)}>{t('Edit')}</button>
                              <button type="button" className="button button-muted" disabled={busy} onClick={() => handleDelete(resource)}>{t('Delete')}</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {resources.length === 0 && (
                    <tr><td colSpan="6" className="report-empty-row">{t('No resources have been added.')}</td></tr>
                  )}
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
