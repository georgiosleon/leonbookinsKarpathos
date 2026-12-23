import { useEffect, useState } from 'react';
import { createExpense, deleteExpense, fetchBookings, fetchExpenses, fetchResources, updateExpense } from '../bookingApi.js';
import { bookingsForExpenseDate } from '../bookingLogic.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';

export const EXPENSE_CATEGORIES = [
  { id: 'CLEANING', label: 'Cleaning', emoji: '🧹' },
  { id: 'MAINTENANCE', label: 'Maintenance / Repairs', emoji: '🔧' },
  { id: 'UTILITIES', label: 'Utilities', emoji: '💡' },
  { id: 'SUPPLIES', label: 'Supplies', emoji: '🧴' },
  { id: 'PLATFORM_FEE', label: 'Platform fee', emoji: '💻' },
  { id: 'TAXES', label: 'Taxes', emoji: '🧾' },
  { id: 'OTHER', label: 'Other', emoji: '📦' },
];

export function expenseCategoryLabel(id) {
  if (!id) return '—';
  const found = EXPENSE_CATEGORIES.find((c) => c.id === id);
  return found ? `${found.emoji} ${found.label}` : id;
}

const empty = () => ({ id: null, propertyId: '', bookingId: '', categoryId: '', expenseDate: new Date().toISOString().slice(0,10), amount: '', vendor: '', note: '' });

export function ExpensesSection() {
  const { t, locale } = useLanguage();
  const { error, notice, clearFeedback, showError, setNotice } = useCrudFeedback();
  const [items, setItems] = useState([]);
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(empty());
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const editing = form.id != null;

  async function load() {
    const [e,r,b] = await Promise.all([fetchExpenses(), fetchResources(), fetchBookings()]);
    setItems(e); setProperties(r); setBookings(b);
  }
  useEffect(() => { load().catch((err) => showError(err.message)); }, []); // eslint-disable-line

  async function submit(ev) {
    ev.preventDefault(); clearFeedback();
    if (!form.propertyId) return showError(t('Select a property.'));
    if (!form.expenseDate) return showError(t('Select a date.'));
    if (!form.categoryId) return showError(t('Select a category.'));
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

  async function doDelete() {
    const item = confirmDelete; if (!item) return;
    setConfirmDelete(null); setBusy(true); clearFeedback();
    try { await deleteExpense(item.id); setItems((cur) => cur.filter((x) => x.id !== item.id)); if (form.id === item.id) setForm(empty()); setNotice(t('Expense deleted.')); }
    catch (err) { showError(err.message); } finally { setBusy(false); }
  }

  const propName = (id) => properties.find((p) => p.id === id)?.name || id || '—';
  const catLabel = (id) => {
    if (!id) return '—';
    const found = EXPENSE_CATEGORIES.find((c) => c.id === id);
    if (found) return `${found.emoji} ${t(found.label)}`;
    return id;
  };
  const bookingOptions = bookingsForExpenseDate(bookings, {
    date: form.expenseDate,
    propertyId: form.propertyId,
    selectedBookingId: form.bookingId,
  });
  const bookingLabel = (booking) => {
    const room = booking.roomName || propName(booking.roomId);
    const guest = booking.name || t('Booking');
    const dates = [booking.startDate, booking.endDate].filter(Boolean).join('–');
    return `${guest} — ${room} — ${dates}`;
  };
  const filteredItems = form.propertyId ? items.filter((item) => item.propertyId === form.propertyId) : items;
  const selectedPropertyName = form.propertyId ? propName(form.propertyId) : '';

  return (
    <section className="panel" aria-label={t('Expenses')}>
      <div className="panel-heading"><div><h2>{t('Expenses')}</h2><p>{t('Track owner costs for profit and accountant reports.')}</p></div></div>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}

      <form className="form-grid" onSubmit={submit}>
        <label className="field"><span>{t('Property')}</span><select value={form.propertyId} onChange={(e)=>setForm((c)=>({...c,propertyId:e.target.value}))}><option value="">{t('Select')}</option>{properties.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>{t('Date')}</span><input type="date" value={form.expenseDate} onChange={(e)=>setForm((c)=>({...c,expenseDate:e.target.value}))} /></label>
        <label className="field"><span>{t('Category')}</span><select value={form.categoryId} onChange={(e)=>setForm((c)=>({...c,categoryId:e.target.value}))}><option value="">{t('Select category')}</option>{EXPENSE_CATEGORIES.map((c)=><option key={c.id} value={c.id}>{c.emoji} {t(c.label)}</option>)}</select></label>
        <label className="field"><span>{t('Amount (€)')}</span><input type="number" min="0" step="0.01" value={form.amount} onChange={(e)=>setForm((c)=>({...c,amount:e.target.value}))} /></label>
        <label className="field"><span>{t('Vendor')}</span><input value={form.vendor} onChange={(e)=>setForm((c)=>({...c,vendor:e.target.value}))} /></label>
        <label className="field">
          <span>{t('Linked booking (optional)')}</span>
          <select value={form.bookingId} onChange={(e)=>setForm((c)=>({...c,bookingId:e.target.value}))}>
            <option value="">{t('No booking')}</option>
            {bookingOptions.map((booking) => (
              <option key={booking.id} value={booking.id}>{bookingLabel(booking)}</option>
            ))}
          </select>
          {form.bookingId && (
            <span className="field-hint">
              {bookingOptions.some((b) => b.id === form.bookingId)
                ? t('Matching bookings for selected date/property.')
                : t('Selected booking is outside the selected date/property.')}
            </span>
          )}
        </label>
        <label className="field"><span>{t('Note')}</span><input value={form.note} onChange={(e)=>setForm((c)=>({...c,note:e.target.value}))} /></label>
        <div className="field" style={{alignSelf:'end'}}>
          <span>&nbsp;</span>
          <div className="action-row"><button className="button button-primary" disabled={busy} type="submit">{editing ? t('Save expense') : t('Add expense')}</button>{editing && <button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm(empty());}}>{t('Cancel')}</button>}</div>
        </div>
      </form>

      <div style={{marginTop:'1rem'}} />
      {form.propertyId && (
        <div className="action-row" style={{ marginBottom: '0.75rem', alignItems: 'center' }}>
          <p className="feedback" role="status" style={{ margin: 0 }}>
            {t('Showing expenses for {property}.', { property: selectedPropertyName })}
          </p>
          {!editing && (
            <button type="button" className="button button-muted" onClick={() => setForm((c) => ({ ...c, propertyId: '' }))}>
              {t('Show all')}
            </button>
          )}
        </div>
      )}
      <div className="report-table-wrap" role="region" aria-label={t('Expenses table')} tabIndex="0">
        <table className="report-table report-table-stack"><thead><tr><th>{t('Date')}</th><th>{t('Property')}</th><th>{t('Category')}</th><th className="num">{t('Amount')}</th><th>{t('Vendor')}</th><th>{t('Note')}</th><th>{t('Actions')}</th></tr></thead>
        <tbody>{filteredItems.map((item)=>(<tr key={item.id}><td data-label={t('Date')}>{item.expenseDate}</td><td data-label={t('Property')}>{propName(item.propertyId)}</td><td data-label={t('Category')}>{catLabel(item.categoryId)}</td><td data-label={t('Amount')} className="num">{formatMoney(Number(item.amount)||0, locale)}</td><td data-label={t('Vendor')}>{item.vendor||'—'}</td><td data-label={t('Note')}>{item.note||'—'}</td><td data-label={t('Actions')}><div className="action-row"><button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm({ ...item, amount: item.amount ?? '', vendor:item.vendor||'', note:item.note||'', categoryId:item.categoryId||'', bookingId:item.bookingId||'' });}}>{t('Edit')}</button><button type="button" className="button button-danger" onClick={()=>setConfirmDelete(item)}>{t('Delete')}</button></div></td></tr>))}
        {filteredItems.length===0 && <tr><td colSpan="7" className="report-empty-row">{items.length === 0 ? t('No expenses yet.') : t('No expenses for this property.')}</td></tr>}</tbody></table>
      </div>
      <ConfirmDialog title={t('Delete expense')} message={confirmDelete ? t('Delete this expense?') : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={doDelete} onCancel={()=>setConfirmDelete(null)} />
    </section>
  );
}
