import { useEffect, useState } from 'react';
import { createCustomerType, deleteCustomerType, fetchCustomerTypes, isAuthRedirectError, logout, updateCustomerType } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function sortItems(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}

export function CustomerTypesPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ name: '', active: true, displayOrder: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  function showError(message) {
    setError(message);
  }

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

  async function handleSubmit(event) {
    event.preventDefault();
    showError('');
    setNotice('');
    if (!name.trim()) { showError(t('Enter a customer type name.')); return; }
    setBusy(true);
    try {
      const created = await createCustomerType({ name: name.trim() });
      setItems((current) => sortItems([...current, created]));
      setName('');
      setNotice(t('Customer type added.'));
    } catch (requestError) {
      showError(t('Could not add customer type: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  function startEdit(item) {
    showError('');
    setNotice('');
    setEditingId(item.id);
    setDraft({ name: item.name ?? '', active: item.active !== false, displayOrder: item.displayOrder == null ? '' : String(item.displayOrder) });
  }

  async function handleSaveEdit(item) {
    showError('');
    setNotice('');
    if (!draft.name.trim()) { showError(t('Enter a customer type name.')); return; }
    const parsedOrder = draft.displayOrder === '' ? null : Number(draft.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) {
      showError(t('Display order must be a positive number.'));
      return;
    }
    setBusy(true);
    try {
      const updated = await updateCustomerType(item.id, { name: draft.name.trim(), active: Boolean(draft.active), displayOrder: parsedOrder });
      setItems((current) => sortItems(current.map((x) => (x.id === item.id ? updated : x))));
      setEditingId(null);
      setNotice(t('Customer type updated.'));
    } catch (requestError) {
      showError(t('Could not update customer type: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  function handleDelete(item) {
    showError('');
    setNotice('');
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
      if (editingId === item.id) setEditingId(null);
      setNotice(t('Customer type deleted.'));
    } catch (requestError) {
      showError(t('Could not delete customer type: {error}', { error: requestError.message }));
    } finally { setBusy(false); }
  }

  async function handleLogout() {
    showError('');
    try { await logout(); } catch (requestError) { showError(t('Could not sign out: {error}', { error: requestError.message })); }
  }

  if (userLoading) {
    return <main className="app-shell"><p className="feedback" role="status">{t('Loading customer types…')}</p></main>;
  }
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

      <section className="panel" aria-label={t('Customer types')}>
        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
        {notice && <p className="feedback feedback-success" role="status">{notice}</p>}
        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            <span>{t('Customer type name *')}</span>
            <input required maxLength="80" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? t('Saving…') : t('Add customer type')}</button>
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
                {items.map((item) => {
                  const editing = editingId === item.id;
                  return (
                    <tr key={item.id}>
                      <td>{editing ? <input type="number" min="1" step="1" value={draft.displayOrder} onChange={(e) => setDraft((d) => ({ ...d, displayOrder: e.target.value }))} style={{ width: '5rem' }} /> : (item.displayOrder ?? '—')}</td>
                      <td>{editing ? <input value={draft.name} maxLength="80" onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} /> : item.name}</td>
                      <td>{editing ? <input type="checkbox" checked={Boolean(draft.active)} onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))} /> : (item.active ? t('Yes') : t('No'))}</td>
                      <td>
                        {editing ? (
                          <div className="form-actions" style={{ gap: '0.5rem' }}>
                            <button type="button" className="button button-primary" disabled={busy} onClick={() => handleSaveEdit(item)}>{t('Save')}</button>
                            <button type="button" className="button button-muted" disabled={busy} onClick={() => setEditingId(null)}>{t('Cancel')}</button>
                          </div>
                        ) : (
                          <div className="form-actions" style={{ gap: '0.5rem' }}>
                            <button type="button" className="button button-muted" onClick={() => startEdit(item)}>{t('Edit')}</button>
                            <button type="button" className="button button-muted" disabled={busy} onClick={() => handleDelete(item)}>{t('Delete')}</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
