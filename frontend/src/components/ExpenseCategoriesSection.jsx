import { useEffect, useState } from 'react';
import { createExpenseCategory, deleteExpenseCategory, fetchExpenseCategories, updateExpenseCategory } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';

const emptyCat = () => ({ id: null, name: '', type: 'OTHER', active: true, displayOrder: '' });

export function ExpenseCategoriesSection() {
  const { t } = useLanguage();
  const { error, notice, clearFeedback, showError, setNotice } = useCrudFeedback();
  const [categories, setCategories] = useState([]);
  const [catForm, setCatForm] = useState(emptyCat());
  const [busy, setBusy] = useState(false);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState(null);
  const editingCat = catForm.id != null;

  async function load() {
    const c = await fetchExpenseCategories();
    setCategories(c);
  }
  useEffect(() => { load().catch((err) => showError(err.message)); }, []); // eslint-disable-line

  async function submitCategory(ev) {
    ev.preventDefault(); clearFeedback();
    if (!catForm.name.trim()) return showError(t('Enter a category name.'));
    setBusy(true);
    try {
      const payload = { name: catForm.name.trim(), type: catForm.type || 'OTHER', active: Boolean(catForm.active), displayOrder: catForm.displayOrder === '' ? null : Number(catForm.displayOrder) };
      if (editingCat) { const saved = await updateExpenseCategory(catForm.id, payload); setCategories((cur)=>cur.map((x)=>x.id===saved.id?saved:x)); setNotice(t('Category updated.')); }
      else { const saved = await createExpenseCategory(payload); setCategories((cur)=>[...cur, saved]); setNotice(t('Category added.')); }
      setCatForm(emptyCat());
    } catch (err) { showError(err.message); } finally { setBusy(false); }
  }

  async function doDeleteCategory() {
    const item = confirmDeleteCat; if (!item) return;
    setConfirmDeleteCat(null); setBusy(true); clearFeedback();
    try { await deleteExpenseCategory(item.id); setCategories((cur) => cur.filter((x) => x.id !== item.id)); if (catForm.id === item.id) setCatForm(emptyCat()); setNotice(t('Category deleted.')); }
    catch (err) { showError(err.message); } finally { setBusy(false); }
  }

  return (
    <section className="panel" aria-label={t('Expense categories')}>
      <div className="panel-heading">
        <div><h2>{t('Expense categories')}</h2><p>{t('Manage categories used by expenses.')}</p></div>
      </div>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}

      <form className="form-grid" onSubmit={submitCategory} style={{marginTop:'0.75rem'}}>
        <label className="field"><span>{t('Category name *')}</span><input required value={catForm.name} onChange={(e)=>setCatForm((c)=>({...c,name:e.target.value}))} /></label>
        <label className="field"><span>{t('Type')}</span><select value={catForm.type} onChange={(e)=>setCatForm((c)=>({...c,type:e.target.value}))}><option value="OWNER_EXPENSE">{t('Owner expense')}</option><option value="MAINTENANCE">{t('Maintenance')}</option><option value="UTILITY">{t('Utility')}</option><option value="PLATFORM_FEE">{t('Platform fee')}</option><option value="TAX">{t('Tax')}</option><option value="OTHER">{t('Other')}</option></select></label>
        <label className="field"><span>{t('Display order')}</span><input type="number" min="1" step="1" value={catForm.displayOrder} onChange={(e)=>setCatForm((c)=>({...c,displayOrder:e.target.value}))} /></label>
        {editingCat && <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={Boolean(catForm.active)} onChange={(e)=>setCatForm((c)=>({...c,active:e.target.checked}))} /></label>}
        <div className="form-actions field-full">
          <button className="button button-primary" disabled={busy} type="submit">{editingCat ? t('Save category') : t('Add')}</button>
          {editingCat && <button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setCatForm(emptyCat());}}>{t('Cancel')}</button>}
        </div>
      </form>
      <div className="report-table-wrap" role="region" aria-label={t('Expense categories table')} tabIndex="0" style={{marginTop:'0.75rem'}}>
        <table className="report-table"><thead><tr><th>{t('Actions')}</th><th>{t('Order')}</th><th>{t('Name')}</th><th>{t('Type')}</th><th>{t('Active')}</th></tr></thead>
        <tbody>{categories.map((c)=>{ const typeLabel = ({OWNER_EXPENSE:t('Owner expense'),MAINTENANCE:t('Maintenance'),UTILITY:t('Utility'),PLATFORM_FEE:t('Platform fee'),TAX:t('Tax'),OTHER:t('Other')})[c.type||'OTHER'] || c.type; return (<tr key={c.id}><td><div className="action-row"><button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setCatForm({id:c.id,name:c.name||'',type:c.type||'OTHER',active:c.active!==false,displayOrder:c.displayOrder??''});}}>{t('Edit')}</button><button type="button" className="button button-danger" onClick={()=>setConfirmDeleteCat(c)}>{t('Delete')}</button></div></td><td>{c.displayOrder ?? '—'}</td><td>{c.name}</td><td>{typeLabel}</td><td>{c.active ? t('Yes') : t('No')}</td></tr>);})}
        {categories.length===0 && <tr><td colSpan="5" className="report-empty-row">{t('No categories yet.')}</td></tr>}</tbody></table>
      </div>
      <ConfirmDialog title={t('Delete category')} message={confirmDeleteCat ? t('Delete this category?') : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={doDeleteCategory} onCancel={()=>setConfirmDeleteCat(null)} />
    </section>
  );
}
