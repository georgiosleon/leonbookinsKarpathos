import { useEffect, useState } from 'react';
import { createExpense, createExpenseCategory, deleteExpense, deleteExpenseCategory, fetchExpenseCategories, fetchExpenses, fetchResources, updateExpense, updateExpenseCategory } from '../bookingApi.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';

const empty = () => ({ id: null, propertyId: '', bookingId: '', categoryId: '', expenseDate: new Date().toISOString().slice(0,10), amount: '', vendor: '', note: '' });
const emptyCat = () => ({ id: null, name: '', type: 'OTHER', active: true, displayOrder: '' });

export function ExpensesSection() {
  const { t, locale } = useLanguage();
  const { error, notice, clearFeedback, showError, setNotice } = useCrudFeedback();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [properties, setProperties] = useState([]);
  const [form, setForm] = useState(empty());
  const [catForm, setCatForm] = useState(emptyCat());
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState(null);
  const [showCategories, setShowCategories] = useState(true);
  const editing = form.id != null;
  const editingCat = catForm.id != null;

  async function load() {
    const [e,c,r] = await Promise.all([fetchExpenses(), fetchExpenseCategories(), fetchResources()]);
    setItems(e); setCategories(c); setProperties(r);
  }
  useEffect(() => { load().catch((err) => showError(err.message)); }, []); // eslint-disable-line

  async function submit(ev) {
    ev.preventDefault(); clearFeedback();
    if (!form.propertyId) return showError(t('Select a property.'));
    if (!form.expenseDate) return showError(t('Select a date.'));
    const amount = Number(form.amount);
    if (form.amount === '' || !Number.isFinite(amount) || amount < 0) return showError(t('Enter a valid amount.'));
    setBusy(true);
    try {
      const payload = { propertyId: form.propertyId, bookingId: form.bookingId || null, categoryId: form.categoryId || null, expenseDate: form.expenseDate, amount, vendor: form.vendor || null, note: form.note || null };
      if (editing) { const saved = await updateExpense(form.id, payload); setItems((cur) => cur.map((x) => x.id === saved.id ? saved : x)); setNotice(t('Expense updated.')); }
      else { const saved = await createExpense(payload); setItems((cur) => [saved, ...cur]); setNotice(t('Expense added.')); }
      setForm(empty());
    } catch (err) { showError(err.message); } finally { setBusy(false); }
  }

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

  async function doDelete() {
    const item = confirmDelete; if (!item) return;
    setConfirmDelete(null); setBusy(true); clearFeedback();
    try { await deleteExpense(item.id); setItems((cur) => cur.filter((x) => x.id !== item.id)); if (form.id === item.id) setForm(empty()); setNotice(t('Expense deleted.')); }
    catch (err) { showError(err.message); } finally { setBusy(false); }
  }
  async function doDeleteCategory() {
    const item = confirmDeleteCat; if (!item) return;
    setConfirmDeleteCat(null); setBusy(true); clearFeedback();
    try { await deleteExpenseCategory(item.id); setCategories((cur) => cur.filter((x) => x.id !== item.id)); if (catForm.id === item.id) setCatForm(emptyCat()); setNotice(t('Category deleted.')); }
    catch (err) { showError(err.message); } finally { setBusy(false); }
  }

  const propName = (id) => properties.find((p) => p.id === id)?.name || id || '—';
  const catName = (id) => categories.find((c) => c.id === id)?.name || '—';

  return (
    <section className="panel" aria-label={t('Expenses')}>
      <div className="panel-heading"><div><h2>{t('Expenses')}</h2><p>{t('Track owner costs for profit and accountant reports.')}</p></div></div>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}

      <div style={{marginBottom:'1rem'}}>
        <div className="panel-heading" style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:'12px'}}>
          <div><h3 style={{display:'inline'}}>{t('Expense categories')}</h3><p>{t('Manage categories used by expenses.')}</p></div>
          <button type="button" className="button button-muted" onClick={() => setShowCategories((v) => !v)}>{showCategories ? t('Hide') : t('Show')}</button>
        </div>
        {showCategories && (<>
        <form className="form-grid" onSubmit={submitCategory} style={{marginTop:'0.75rem'}}>
          <label className="field"><span>{t('Category name *')}</span><input required value={catForm.name} onChange={(e)=>setCatForm((c)=>({...c,name:e.target.value}))} /></label>
          <label className="field"><span>{t('Type')}</span><select value={catForm.type} onChange={(e)=>setCatForm((c)=>({...c,type:e.target.value}))}><option value="OWNER_EXPENSE">{t('Owner expense')}</option><option value="MAINTENANCE">{t('Maintenance')}</option><option value="UTILITY">{t('Utility')}</option><option value="PLATFORM_FEE">{t('Platform fee')}</option><option value="TAX">{t('Tax')}</option><option value="OTHER">{t('Other')}</option></select></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" min="1" step="1" value={catForm.displayOrder} onChange={(e)=>setCatForm((c)=>({...c,displayOrder:e.target.value}))} /></label>
          {editingCat && <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={Boolean(catForm.active)} onChange={(e)=>setCatForm((c)=>({...c,active:e.target.checked}))} /></label>}
          <div className="action-row"><button className="button button-primary" disabled={busy} type="submit">{editingCat ? t('Save category') : t('Add category')}</button>{editingCat && <button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setCatForm(emptyCat());}}>{t('Cancel')}</button>}</div>
        </form>
        <div className="report-table-wrap" role="region" aria-label={t('Expense categories table')} tabIndex="0" style={{marginTop:'0.75rem'}}>
          <table className="report-table"><thead><tr><th>{t('Name')}</th><th>{t('Type')}</th><th>{t('Active')}</th><th>{t('Actions')}</th></tr></thead>
          <tbody>{categories.map((c)=>{ const typeLabel = ({OWNER_EXPENSE:t('Owner expense'),MAINTENANCE:t('Maintenance'),UTILITY:t('Utility'),PLATFORM_FEE:t('Platform fee'),TAX:t('Tax'),OTHER:t('Other')})[c.type||'OTHER'] || c.type; return (<tr key={c.id}><td>{c.name}</td><td>{typeLabel}</td><td>{c.active ? t('Yes') : t('No')}</td><td><div className="action-row"><button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setCatForm({id:c.id,name:c.name||'',type:c.type||'OTHER',active:c.active!==false,displayOrder:c.displayOrder??''});}}>{t('Edit')}</button><button type="button" className="button button-danger" onClick={()=>setConfirmDeleteCat(c)}>{t('Delete')}</button></div></td></tr>);})}
          {categories.length===0 && <tr><td colSpan="4" className="report-empty-row">{t('No categories yet.')}</td></tr>}</tbody></table>
        </div>
        </>)}
      </div>

      <form className="form-grid" onSubmit={submit}>
        <label className="field"><span>{t('Property')}</span><select value={form.propertyId} onChange={(e)=>setForm((c)=>({...c,propertyId:e.target.value}))}><option value="">{t('Select')}</option>{properties.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>{t('Date')}</span><input type="date" value={form.expenseDate} onChange={(e)=>setForm((c)=>({...c,expenseDate:e.target.value}))} /></label>
        <label className="field"><span>{t('Category')}</span><select value={form.categoryId} onChange={(e)=>setForm((c)=>({...c,categoryId:e.target.value}))}><option value="">{t('Unspecified')}</option>{categories.filter((c)=>c.active!==false || c.id===form.categoryId).map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>{t('Amount (€)')}</span><input type="number" min="0" step="0.01" value={form.amount} onChange={(e)=>setForm((c)=>({...c,amount:e.target.value}))} /></label>
        <label className="field"><span>{t('Vendor')}</span><input value={form.vendor} onChange={(e)=>setForm((c)=>({...c,vendor:e.target.value}))} /></label>
        <label className="field"><span>{t('Booking ID (optional)')}</span><input value={form.bookingId} onChange={(e)=>setForm((c)=>({...c,bookingId:e.target.value}))} placeholder={t('Link to booking')} /></label>
        <label className="field"><span>{t('Note')}</span><input value={form.note} onChange={(e)=>setForm((c)=>({...c,note:e.target.value}))} /></label>
        <div className="action-row"><button className="button button-primary" disabled={busy} type="submit">{editing ? t('Save expense') : t('Add expense')}</button>{editing && <button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm(empty());}}>{t('Cancel')}</button>}</div>
      </form>

      <div className="report-table-wrap" role="region" aria-label={t('Expenses table')} tabIndex="0">
        <table className="report-table"><thead><tr><th>{t('Date')}</th><th>{t('Property')}</th><th>{t('Category')}</th><th>{t('Amount')}</th><th>{t('Vendor')}</th><th>{t('Note')}</th><th>{t('Actions')}</th></tr></thead>
        <tbody>{items.map((item)=>(<tr key={item.id}><td>{item.expenseDate}</td><td>{propName(item.propertyId)}</td><td>{catName(item.categoryId)}</td><td>{formatMoney(Number(item.amount)||0, locale)}</td><td>{item.vendor||'—'}</td><td>{item.note||'—'}</td><td><div className="action-row"><button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm({ ...item, amount: item.amount ?? '', vendor:item.vendor||'', note:item.note||'', categoryId:item.categoryId||'', bookingId:item.bookingId||'' });}}>{t('Edit')}</button><button type="button" className="button button-danger" onClick={()=>setConfirmDelete(item)}>{t('Delete')}</button></div></td></tr>))}
        {items.length===0 && <tr><td colSpan="7" className="report-empty-row">{t('No expenses yet.')}</td></tr>}</tbody></table>
      </div>
      <ConfirmDialog title={t('Delete expense')} message={confirmDelete ? t('Delete this expense?') : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={doDelete} onCancel={()=>setConfirmDelete(null)} />
      <ConfirmDialog title={t('Delete category')} message={confirmDeleteCat ? t('Delete this category?') : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={doDeleteCategory} onCancel={()=>setConfirmDeleteCat(null)} />
    </section>
  );
}
