import { useEffect, useState } from 'react';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { createAutofillRule, deleteAutofillRule, fetchAutofillRules, isAuthRedirectError, logout, restoreDefaultAutofillRules, updateAutofillRule } from '../bookingApi.js';
import { AUTOFILL_SAMPLE_TEXTS, extractBookingFromText } from '../bookingAutofill.js';

const emptyRule = () => ({
  id: null, name: '', enabled: true, priority: 100, sourceHint: 'Generic',
  namePattern: '', checkInPattern: '', checkOutPattern: '', guestsPattern: '',
  confirmationPattern: '', totalPattern: '', emailPattern: '', notes: '',
});

const FIELDS = [
  ['namePattern', 'Guest name regex'],
  ['checkInPattern', 'Check-in regex'],
  ['checkOutPattern', 'Check-out regex'],
  ['guestsPattern', 'Guests regex'],
  ['confirmationPattern', 'Confirmation/id regex'],
  ['totalPattern', 'Total/amount regex'],
  ['emailPattern', 'Email regex'],
];

export function AutofillRulesPage() {
  const { t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(emptyRule());
  const [sampleText, setSampleText] = useState(AUTOFILL_SAMPLE_TEXTS[0].text);
  const [testResult, setTestResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const isAdmin = currentUser?.role === 'ADMIN';

  async function load() {
    const data = await fetchAutofillRules();
    setRules(data);
  }

  useEffect(() => {
    if (!isAdmin) return;
    load().catch((e) => { if (!isAuthRedirectError(e)) setError(e.message); });
  }, [isAdmin]);

  function selectRule(rule) {
    setForm({
      id: rule.id, name: rule.name || '', enabled: !!rule.enabled, priority: rule.priority ?? 100,
      sourceHint: rule.sourceHint || 'Generic', namePattern: rule.namePattern || '', checkInPattern: rule.checkInPattern || '',
      checkOutPattern: rule.checkOutPattern || '', guestsPattern: rule.guestsPattern || '', confirmationPattern: rule.confirmationPattern || '',
      totalPattern: rule.totalPattern || '', emailPattern: rule.emailPattern || '', notes: rule.notes || '',
    });
    setNotice(''); setError('');
  }

  async function onSave(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { ...form, priority: Number(form.priority) || 100 };
      if (form.id) await updateAutofillRule(form.id, payload);
      else await createAutofillRule(payload);
      setNotice(form.id ? t('Rule saved.') : t('Rule created.'));
      setForm(emptyRule());
      await load();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); } finally { setBusy(false); }
  }

  async function doDelete() {
    if (!confirmDelete) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await deleteAutofillRule(confirmDelete.id);
      if (form.id === confirmDelete.id) setForm(emptyRule());
      setConfirmDelete(null);
      setNotice(t('Rule deleted.'));
      await load();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); } finally { setBusy(false); }
  }

  async function onRestoreDefaults() {
    setBusy(true); setError(''); setNotice('');
    try {
      const data = await restoreDefaultAutofillRules();
      setRules(data);
      setNotice(t('Default rules restored (custom rules kept).'));
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); } finally { setBusy(false); }
  }

  function runTest() {
    const ruleToTest = form.namePattern || form.checkInPattern || form.checkOutPattern || form.guestsPattern || form.confirmationPattern || form.totalPattern || form.emailPattern
      ? [{ ...form, enabled: true, name: form.name || 'Current editor rule' }]
      : rules.filter((r) => r.enabled);
    setTestResult(extractBookingFromText(sampleText, ruleToTest));
  }

  async function handleLogout() {
    try { await logout(); } catch (e) { setError(t('Could not sign out: {error}', { error: e.message })); }
  }

  if (userLoading) return <main className="app-shell"><p className="feedback" role="status">{t('Loading booking data…')}</p></main>;
  if (!isAdmin) return <main className="app-shell"><p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p></main>;

  return (
    <main className="app-shell">
      <AppHeader currentPage="autofill-rules" modeId="rooms" isAdmin={isAdmin} canAccessReports={isAdmin} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={['rooms']} />
      <PageHelp pageId="autofill-rules" />
      <div className="panel-heading" style={{ marginBottom: '1rem' }}>
        <div>
          <h1>✨ {t('Autofill rules')}</h1>
          <p>{t('Define regex rules (first capture group = value). Left: rules. Right: test with examples.')}</p>
        </div>
        <div className="report-actions">
          <button type="button" className="button button-muted" onClick={onRestoreDefaults} disabled={busy}>{t('Restore defaults')}</button>
          <button type="button" className="button button-muted" onClick={() => { setForm(emptyRule()); setNotice(''); setError(''); }}>{t('New rule')}</button>
        </div>
      </div>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}

      <div className="autofill-rules-layout">
        <section className="panel" aria-label={t('Rules')}>
          <h2>{t('Rules')}</h2>
          <div className="report-table-wrap" role="region" tabIndex="0" style={{ marginBottom: '1rem' }}>
            <table className="report-table">
              <thead><tr><th>{t('Actions')}</th><th>{t('Priority')}</th><th>{t('Source')}</th><th>{t('Enabled')}</th><th>{t('Name')}</th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="action-row">
                        <button type="button" className="button button-muted" onClick={() => selectRule(r)}>{t('Edit')}</button>
                        <button type="button" className="button button-caution" onClick={() => setConfirmDelete(r)}>{t('Delete')}</button>
                      </div>
                    </td>
                    <td>{r.priority}</td>
                    <td>{r.sourceHint || '—'}</td>
                    <td>{r.enabled ? t('Yes') : t('No')}</td>
                    <td>{r.name}</td>
                  </tr>
                ))}
                {rules.length === 0 && <tr><td colSpan="5" className="report-empty-row">{t('No rules yet.')}</td></tr>}
              </tbody>
            </table>
          </div>

          <h3>{form.id ? t('Edit rule') : t('New rule')}</h3>
          <form onSubmit={onSave} className="form-grid autofill-rule-form">
            <label className="field"><span>{t('Name *')}</span><input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} /></label>
            <label className="field"><span>{t('Priority')}</span><input type="number" value={form.priority} onChange={(e)=>setForm({...form,priority:e.target.value})} /></label>
            <label className="field"><span>{t('Source')}</span><input value={form.sourceHint} onChange={(e)=>setForm({...form,sourceHint:e.target.value})} placeholder="Generic / Booking.com / Airbnb" /></label>
            <label className="field"><span>{t('Enabled')}</span><select value={String(form.enabled)} onChange={(e)=>setForm({...form,enabled:e.target.value==='true'})}><option value="true">{t('Yes')}</option><option value="false">{t('No')}</option></select></label>
            {FIELDS.map(([key, label]) => (
              <label className="field field-full" key={key}>
                <span>{t(label)}</span>
                <input value={form[key]} onChange={(e)=>setForm({...form,[key]:e.target.value})} placeholder={t('Regex with first capture group')} />
              </label>
            ))}
            <label className="field field-full"><span>{t('Notes')}</span><textarea rows="2" value={form.notes} onChange={(e)=>setForm({...form,notes:e.target.value})} /></label>
            <div className="form-actions" style={{ marginTop: 0 }}>
              <button className="button button-primary" type="submit" disabled={busy}>{form.id ? t('Save rule') : t('Create rule')}</button>
              {form.id && <button type="button" className="button button-muted" onClick={()=>setForm(emptyRule())}>{t('Cancel')}</button>}
            </div>
          </form>
        </section>

        <section className="panel" aria-label={t('Test / examples')}>
          <h2>{t('Test / examples')}</h2>
          <label className="field">
            <span>{t('Sample')}</span>
            <select onChange={(e) => { const s = AUTOFILL_SAMPLE_TEXTS.find((x) => x.name === e.target.value); if (s) setSampleText(s.text); }}>
              {AUTOFILL_SAMPLE_TEXTS.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </label>
          <label className="field" style={{ marginTop: '0.75rem' }}>
            <span>{t('Sample email/text')}</span>
            <textarea rows="16" value={sampleText} onChange={(e)=>setSampleText(e.target.value)} />
          </label>
          <div className="form-actions" style={{ marginTop: '0.75rem' }}>
            <button type="button" className="button button-primary" onClick={runTest}>🔎 {t('Test extraction')}</button>
            <span className="field-hint">{t('Tests current editor rule if it has patterns, otherwise all enabled rules.')}</span>
          </div>

          {testResult && (
            <div style={{ marginTop: '1rem' }}>
              <h3>{t('Result')}</h3>
              <div className="report-table-wrap" role="region" tabIndex="0">
                <table className="report-table">
                  <thead><tr><th>{t('Field')}</th><th>{t('Value')}</th><th>{t('Confidence')}</th><th>{t('Source')}</th></tr></thead>
                  <tbody>
                    {['name','startDate','endDate','numOfGuests','charge','platformReservationId','email'].map((k) => {
                      const v = testResult.fields[k];
                      return <tr key={k}><td>{k}</td><td>{v?.value || '—'}</td><td>{v?.confidence || 'not found'}</td><td>{v?.source || '—'}</td></tr>;
                    })}
                  </tbody>
                </table>
              </div>
              {testResult.warnings?.length > 0 && <p className="field-hint field-hint-warning" style={{ marginTop: '0.5rem' }}>{testResult.warnings.join(' ')}</p>}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        title={t('Delete rule')}
        message={confirmDelete ? t('Delete rule "{name}"?', { name: confirmDelete.name }) : ''}
        confirmLabel={t('Delete')}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </main>
  );
}
