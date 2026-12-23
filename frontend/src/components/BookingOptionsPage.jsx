import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { RoomsSection } from './RoomsSection.jsx';
import { logout, isAuthRedirectError, fetchPassThroughRules, createPassThroughRule, updatePassThroughRule, deletePassThroughRule } from '../bookingApi.js';
import { formatMoney } from '../i18n.jsx';
import { FINANCE_CATEGORIES } from '../financeCategories.js';

const BOOKING_COST_CATEGORIES = FINANCE_CATEGORIES;
const EXPENSE_CATEGORIES = FINANCE_CATEGORIES;

const ROOM_TYPE_OPTIONS = [
  { value: '', label: 'All room types' },
  { value: 'APARTMENT_ROOM', label: 'Apartment / room' },
  { value: 'DETACHED_LT_80', label: 'Detached house <= 80 sqm' },
  { value: 'DETACHED_GT_80', label: 'Detached house > 80 sqm' },
];

function emptyRule() {
  return { name: 'Climate fee', active: true, appliesToRoomType: '', seasonStartMmdd: '04-01', seasonEndMmdd: '10-31', unit: 'PER_NIGHT', amountPerNight: '8.00', displayOrder: 0 };
}

export function BookingOptionsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [error, setError] = useState('');
  const [rules, setRules] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [ruleForm, setRuleForm] = useState(emptyRule());
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [savingRule, setSavingRule] = useState(false);
  const locale = language === 'el' ? 'el-GR' : 'en-GB';

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => { if (isAdmin) void loadRules(); }, [isAdmin]);

  async function loadRules() {
    setRulesLoading(true);
    try { setRules(await fetchPassThroughRules()); }
    catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
    finally { setRulesLoading(false); }
  }

  async function handleLogout() {
    setError('');
    try { await logout(); } catch (e) { if (!isAuthRedirectError(e)) setError(t('Could not sign out: {error}', { error: e.message })); }
  }

  async function saveRule(e) {
    e.preventDefault();
    setSavingRule(true); setError('');
    try {
      const payload = { ...ruleForm, amountPerNight: Number(ruleForm.amountPerNight || 0), displayOrder: ruleForm.displayOrder === '' ? null : Number(ruleForm.displayOrder) };
      if (editingRuleId) await updatePassThroughRule(editingRuleId, payload);
      else await createPassThroughRule(payload);
      setRuleForm(emptyRule()); setEditingRuleId(null);
      await loadRules();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); }
    finally { setSavingRule(false); }
  }

  async function removeRule(id) {
    if (!window.confirm(t('Delete this rule?'))) return;
    setError('');
    try { await deletePassThroughRule(id); await loadRules(); } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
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

      <RoomsSection allowedResourceTypes={allowedResourceTypes} />

      <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Pass-through rules')}</h2>
            <p>{t('Auto-calc suggestions for pass-throughs (e.g. climate fee). Edit rules when regulations change.')}</p>
          </div>
        </div>

        <form className="form-grid" onSubmit={saveRule}>
          <label className="field"><span>{t('Name')}</span><input value={ruleForm.name} onChange={(e)=>setRuleForm({...ruleForm, name:e.target.value})} required /></label>
          <label className="field"><span>{t('Applies to room type')}</span>
            <select value={ruleForm.appliesToRoomType} onChange={(e)=>setRuleForm({...ruleForm, appliesToRoomType:e.target.value})}>
              {ROOM_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
            </select>
          </label>
          <label className="field"><span>{t('Season start (MM-DD)')}</span><input value={ruleForm.seasonStartMmdd||''} onChange={(e)=>setRuleForm({...ruleForm, seasonStartMmdd:e.target.value})} placeholder="04-01" /></label>
          <label className="field"><span>{t('Season end (MM-DD)')}</span><input value={ruleForm.seasonEndMmdd||''} onChange={(e)=>setRuleForm({...ruleForm, seasonEndMmdd:e.target.value})} placeholder="10-31" /></label>
          <label className="field"><span>{t('Amount per night (€)')}</span><input type="number" min="0" step="0.01" value={ruleForm.amountPerNight} onChange={(e)=>setRuleForm({...ruleForm, amountPerNight:e.target.value})} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" value={ruleForm.displayOrder} onChange={(e)=>setRuleForm({...ruleForm, displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!ruleForm.active} onChange={(e)=>setRuleForm({...ruleForm, active:e.target.checked})} /></label>
          <div className="form-actions" style={{alignSelf:'end'}}>
            <button type="submit" className="button button-primary" disabled={savingRule}>{editingRuleId ? t('Update rule') : t('Add rule')}</button>
            {editingRuleId && <button type="button" className="button button-muted" onClick={()=>{ setEditingRuleId(null); setRuleForm(emptyRule()); }}>{t('Cancel')}</button>}
          </div>
        </form>

        {rulesLoading ? <p className="feedback">{t('Loading...')}</p> : (
          <div className="report-table-wrap" style={{marginTop:'12px'}}>
            <table className="report-table">
              <thead><tr><th>{t('Name')}</th><th>{t('Room type')}</th><th>{t('Season')}</th><th>{t('Amount/night')}</th><th>{t('Active')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.appliesToRoomType || t('All room types')}</td>
                    <td>{r.seasonStartMmdd || '—'} .. {r.seasonEndMmdd || '—'}</td>
                    <td>{formatMoney(Number(r.amountPerNight||0), locale)}</td>
                    <td>{r.active ? t('Yes') : t('No')}</td>
                    <td>{r.displayOrder ?? ''}</td>
                    <td>
                      <button type="button" className="button button-muted" onClick={()=>{ setEditingRuleId(r.id); setRuleForm({ name:r.name, active:r.active, appliesToRoomType:r.appliesToRoomType||'', seasonStartMmdd:r.seasonStartMmdd||'', seasonEndMmdd:r.seasonEndMmdd||'', unit:r.unit||'PER_NIGHT', amountPerNight:String(r.amountPerNight ?? ''), displayOrder:r.displayOrder ?? 0 }); }}>{t('Edit')}</button>{' '}
                      <button type="button" className="button button-muted" onClick={()=>removeRule(r.id)}>{t('Delete')}</button>
                    </td>
                  </tr>
                ))}
                {rules.length === 0 && <tr><td colSpan="7" className="report-empty-row">{t('No rules yet.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Booking cost categories')}</h2>
            <p>{t('Used for per-booking costs (e.g. commission, extra cleaning).')}</p>
          </div>
        </div>
        <div className="report-table-wrap">
          <table className="report-table">
            <thead><tr><th>{t('Category')}</th><th>{t('ID')}</th></tr></thead>
            <tbody>
              {BOOKING_COST_CATEGORIES.map((c) => <tr key={c.id}><td>{c.emoji} {t(c.label)}</td><td><code>{c.id}</code></td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Expense categories')}</h2>
            <p>{t('Used for property/business expenses (Expenses page).')}</p>
          </div>
        </div>
        <div className="report-table-wrap">
          <table className="report-table">
            <thead><tr><th>{t('Category')}</th><th>{t('ID')}</th></tr></thead>
            <tbody>
              {EXPENSE_CATEGORIES.map((c) => <tr key={c.id}><td>{c.emoji} {t(c.label)}</td><td><code>{c.id}</code></td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
