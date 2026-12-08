import { useEffect, useState } from 'react';
import { createCustomerType, deleteCustomerType, fetchCustomerTypes, isAuthRedirectError, logout, updateCustomerType } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { useCrudFeedback } from '../useCrudFeedback.js';

function sortItems(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}

function emptyForm() {
  return { id: null, name: '', active: true, displayOrder: '' };
}

export function CustomerTypesPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const [items, setItems] = useState([]);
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
    fetchCustomerTypes()
      .then((data) => { if (active) setItems(sortItems(data)); })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load customer types: {error}', { error: requestError.message }));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, userLoading, isAdmin]);

  function resetForm() {
    setForm(emptyForm());
    clearFeedback();
  }

  function startEdit(item) {
    clearFeedback();
    setForm({
      id: item.id,
      name: item.name ?? '',
      active: item.active !== false,
      displayOrder: item.displayOrder == null ? '' : String(item.displayOrder),
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFeedback();
    if (!form.name.trim()) { showError(t('Enter a customer type name.')); return; }
    const parsedOrder = form.displayOrder === '' ? null : Number(form.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) {
      showError(t('Display order must be a positive number.'));
      return;
    }
    setBusy(true);
    try {
      if (isEditing) {
        const updated = await updateCustomerType(form.id, { name: form.name.trim(), active: Boolean(form.active), displayOrder: parsedOrder });
        setItems((current) => sortItems(current.map((x) => (x.id === form.id ? updated : x))));
        setNotice(t('Customer type updated.'));
      } else {
        const created = await createCustomerType({ name: form.name.trim() });
        setItems((current) => sortItems([...current, created]));
        setNotice(t('Customer type added.'));
      }
      setForm(emptyForm());
    } catch (requestError) {
      showError(t(isEditing ? 'Could not update customer type: {error}' : 'Could not add customer type: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  function handleDelete(item) {
    clearFeedback();
    setConfirmDelete(item);
  }

  async function confirmDeleteItem() {
    const item = confirmDelete;
    if (!item) return;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteCustomerType(item.id);
      setItems((current) => current.filter((x) => x.id !== item.id));
      if (form.id === item.id) setForm(emptyForm());
      setNotice(t('Customer type deleted.'));
    } catch (requestError) {
      showError(t('Could not delete customer type: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  async function handleLogout() {
    clearFeedback();
    try { await logout(); } catch (requestError) { showError(t('Could not sign out: {error}', { error: requestError.message })); }
  }

  if (userLoading) return <main className="app-shell"><p className="feedback" role="status">{t('Loading customer types…')}</p></main>;
  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader title={t('Manage customer types')} currentPage="customer-types" isAdmin={false} canAccessReports={false} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader title={t('Manage customer types')} currentPage="customer-types" isAdmin={isAdmin} canAccessReports={isAdmin} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />

      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

      <section className="panel" aria-label={isEditing ? t('Edit customer type') : t('Add customer type')}>
        <div className="panel-heading">
          <div><h2>{isEditing ? t('Edit customer type') : t('Add customer type')}</h2></div>
        </div>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            <span>{t('Customer type name *')}</span>
            <input required maxLength="80" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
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
          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? t('Saving…') : isEditing ? t('Save customer type') : t('Add customer type')}
            </button>
            {isEditing && <button type="button" className="button button-muted" onClick={resetForm} disabled={busy}>{t('Cancel')}</button>}
          </div>
        </form>
      </section>

      <section className="panel" aria-label={t('Customer types')}>
        {loading ? <p className="feedback" role="status">{t('Loading customer types…')}</p> : (
          <div className="report-table-wrap" role="region" aria-label={t('Customer types')} tabIndex="0">
            <table className="report-table">
              <thead>
                <tr>
                  <th>{t('Order')}</th>
                  <th>{t('Name')}</th>
                  <th>{t('Active')}</th>
                  <th>{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.displayOrder ?? '—'}</td>
                    <td>{item.name}</td>
                    <td>{item.active ? t('Yes') : t('No')}</td>
                    <td>
                      <div className="form-actions" style={{ gap: '0.5rem' }}>
                        <button type="button" className="button button-muted" onClick={() => startEdit(item)} disabled={busy}>{t('Edit')}</button>
                        <button type="button" className="button button-muted" onClick={() => handleDelete(item)} disabled={busy}>{t('Delete')}</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && <tr><td colSpan="4" className="report-empty-row">{t('No customer types have been added.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        title={t('Delete customer type')}
        message={confirmDelete ? t('Delete customer type {name}? This is only possible when it is not used by bookings.', { name: confirmDelete.name }) : ''}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        onConfirm={confirmDeleteItem}
        onCancel={() => setConfirmDelete(null)}
      />
    </main>
  );
}
