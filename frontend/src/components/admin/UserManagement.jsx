import { useEffect, useState } from 'react';
import { isAuthRedirectError, logout } from '../../bookingApi.js';
import { createUser, deleteUser, fetchUsers, updateUser } from '../../usersApi.js';
import { useLanguage } from '../../i18n.jsx';
import { ConfirmDialog } from '../ConfirmDialog.jsx';
import { AppHeader } from '../AppHeader.jsx';
import { PageHelp } from '../PageHelp.jsx';
import { useCurrentUser } from '../../useCurrentUser.js';
import { useCrudFeedback } from '../../useCrudFeedback.js';

const roleOptions = ['ADMIN', 'OPERATOR', 'GUEST'];

function emptyUser() {
  return { id: null, username: '', email: '', role: 'OPERATOR', active: true, password: '' };
}

export function UserManagement({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyUser());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { error, notice, setNotice, showError, clearFeedback } = useCrudFeedback();
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null);
  const isEditing = form.id != null;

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
    fetchUsers()
      .then((data) => {
        if (active) setUsers([...data].sort((left, right) => left.username.localeCompare(right.username)));
      })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load users: {error}', { error: requestError.message }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t, userLoading, isAdmin]);

  function openEdit(user) {
    clearFeedback();
    setForm({
      id: user.id,
      username: user.username,
      email: user.email || '',
      role: user.role || 'OPERATOR',
      active: user.active !== false,
      password: '',
    });
  }

  function resetForm() {
    setForm(emptyUser());
    clearFeedback();
  }

  function updateForm(field) {
    return (event) => {
      const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
      setForm((current) => ({ ...current, [field]: value }));
    };
  }

  function setUsersFromSaved(savedUser, isEdit) {
    setUsers((current) => {
      const next = isEdit
        ? current.map((user) => (user.id === savedUser.id ? { ...user, ...savedUser } : user))
        : [...current, savedUser];
      return next.sort((left, right) => left.username.localeCompare(right.username));
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      if (isEditing) {
        const saved = await updateUser(form);
        setUsersFromSaved(saved, true);
        setNotice(t('User saved.'));
      } else {
        const created = await createUser({
          username: form.username,
          email: form.email,
          role: form.role,
          active: form.active,
          password: form.password,
        });
        setUsersFromSaved(created, false);
        setNotice(t('User added.'));
      }
      setForm(emptyUser());
    } catch (requestError) {
      showError(t('Could not save user: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  function handleDelete(user) {
    clearFeedback();
    setConfirmDeleteUser(user);
  }

  async function confirmDelete() {
    const user = confirmDeleteUser;
    if (!user) return;
    setConfirmDeleteUser(null);
    setBusy(true);
    try {
      await deleteUser(user.id);
      setUsers((current) => current.filter((u) => u.id !== user.id));
      if (form.id === user.id) setForm(emptyUser());
      setNotice(t('User deleted.'));
    } catch (requestError) {
      showError(t('Could not delete user: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    clearFeedback();
    try {
      await logout();
    } catch (requestError) {
      showError(t('Could not sign out: {error}', { error: requestError.message }));
    }
  }

  if (userLoading) {
    return <main className="app-shell"><p className="feedback" role="status">{t('Loading users…')}</p></main>;
  }

  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader
          currentPage="users"
          isAdmin={false}
          canAccessReports={false}
          currentUser={currentUser}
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
        currentPage="users"
        isAdmin={true}
        canAccessReports={true}
        currentUser={currentUser}
        onLogout={handleLogout}
        allowedResourceTypes={allowedResourceTypes}
      />
      <PageHelp pageId="users" />

      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

      <section className="panel" aria-label={isEditing ? t('Edit user') : t('Add user')}>
        <div className="panel-heading">
          <div>
            <h2>{isEditing ? t('Edit user') : t('Add user')}</h2>
          </div>
        </div>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            <span>{t('Username *')}</span>
            <input required value={form.username} onChange={updateForm('username')} />
          </label>
          <label className="field">
            <span>{t('Email *')}</span>
            <input required type="email" value={form.email} onChange={updateForm('email')} />
          </label>
          <label className="field">
            <span>{t('Active')}</span>
            <input type="checkbox" checked={form.active} onChange={updateForm('active')} />
          </label>
          <div className="field" aria-hidden="true" />
          <label className="field">
            <span>{isEditing ? t('New password (leave blank to keep)') : t('Password *')}</span>
            <input
              required={!isEditing}
              type="password"
              minLength={isEditing ? undefined : 8}
              value={form.password}
              onChange={updateForm('password')}
              autoComplete="new-password"
            />
          </label>
          <label className="field">
            <span>{t('Role')}</span>
            <select value={form.role} onChange={updateForm('role')}>
              {roleOptions.map((role) => <option key={role} value={role}>{t(role)}</option>)}
            </select>
          </label>
          <div className="form-actions field-full">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? t('Saving…') : isEditing ? t('Save user') : t('Add user')}
            </button>
            {isEditing && (
              <button type="button" className="button button-muted" onClick={resetForm} disabled={busy}>
                {t('Cancel')}
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="panel" aria-label={t('Users')}>
        {loading
          ? <p className="feedback" role="status">{t('Loading users…')}</p>
          : (
            <div className="report-table-wrap" role="region" aria-label={t('Users')} tabIndex="0">
              <table className="report-table report-table-stack">
                <thead>
                  <tr>
                    <th>{t('Actions')}</th>
                    <th>{t('Username')}</th>
                    <th>{t('Email')}</th>
                    <th>{t('Role')}</th>
                    <th>{t('Active')}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td data-label={t('Actions')}>
                        <div className="form-actions" style={{ gap: '0.5rem' }}>
                          <button type="button" className="button button-muted" onClick={() => openEdit(user)} disabled={busy}>
                            {t('Edit')}
                          </button>
                          <button type="button" className="button button-muted" onClick={() => handleDelete(user)} disabled={busy}>
                            {t('Delete')}
                          </button>
                        </div>
                      </td>
                      <td data-label={t('Username')}>{user.username}</td>
                      <td data-label={t('Email')}>{user.email || '—'}</td>
                      <td data-label={t('Role')}>{t(user.role)}</td>
                      <td data-label={t('Active')}>{user.active ? <span className="status-badge status-badge-success">{t('Active')}</span> : <span className="status-badge status-badge-muted">{t('Inactive')}</span>}</td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr><td colSpan="5" className="report-empty-row">{t('No users found.')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
      </section>

      <ConfirmDialog
        title={t('Delete user')}
        message={confirmDeleteUser ? t('Are you sure you want to delete {username}?', { username: confirmDeleteUser.username }) : ''}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteUser(null)}
      />
    </main>
  );
}

export default UserManagement;
