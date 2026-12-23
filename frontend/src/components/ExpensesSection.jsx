import { useEffect, useState } from 'react';
import { createExpense, deleteExpense, fetchBookings, fetchExpenses, fetchResources, updateExpense } from '../bookingApi.js';
import { bookingsForExpenseDate } from '../bookingLogic.js';
import { EXPENSE_CATEGORIES, duplicateBookingCosts, financeCategoryLabel } from '../financeCategories.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';

export { EXPENSE_CATEGORIES, financeCategoryLabel as expenseCategoryLabel } from '../financeCategories.js';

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
    const duplicateCosts = duplicateBookingCosts(form, bookings, items).filter((d) => d.source === 'bookingCost');
    if (duplicateCosts.length) {
      return showError(t('This booking already has a {category} cost. Record it in the booking form instead of a linked expense to avoid double counting.', {
        category: financeCategoryLabel(form.categoryId, t),
      }));
    }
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
  const catLabel = (id) => financeCategoryLabel(id, t);
  const bookingOptions = bookingsForExpenseDate(bookings, {
    date: form.expenseDate,
    propertyId: form.propertyId,
    selectedBookingId: form.bookingId,
  });
  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const bookingLabel = (booking) => {
    const room = booking.roomName || propName(booking.roomId);
    const guest = booking.name || t('Booking');
    const dates = [booking.startDate, booking.endDate].filter(Boolean).join('–');
    return `${guest} — ${room} — ${dates}`;
  };
  const linkedBookingCell = (bookingId) => {
    const booking = bookingById.get(bookingId);
    if (!booking) return '—';
    return bookingLabel(booking);
  };
  const filteredItems = form.propertyId ? items.filter((item) => item.propertyId === form.propertyId) : items;
  const selectedPropertyName = form.propertyId ? propName(form.propertyId) : '';
  const totalAmount = filteredItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const byCategory = filteredItems.reduce((map, item) => {
    const key = item.categoryId || '__none__';
    map.set(key, (map.get(key) || 0) + (Number(item.amount) || 0));
    return map;
  }, new Map());
  const topCategories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const formDuplicates = duplicateBookingCosts(form, bookings, items);
  const duplicateRows = filteredItems.filter((item) => duplicateBookingCosts(item, bookings, items).length > 0);

  return (
    <section className="panel" aria-label={t('Expenses')}>
      <div className="panel-heading"><div><h2>{t('Expenses')}</h2><p>{t('Track owner costs for profit and accountant reports.')}</p></div></div>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback" role="status">{notice}</p>}

      <form className="form-grid" onSubmit={submit}>
        <label className="field"><span>{t('Property')}</span><select value={form.propertyId} onChange={(e)=>setForm((c)=>({...c,propertyId:e.target.value,bookingId:''}))}><option value="">{t('Select')}</option>{properties.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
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
          {formDuplicates.length > 0 && (
            <span className="field-hint field-hint-warning" role="status">
              {t('Potential duplicate: {count} matching cost/expense line(s) on this booking ({amount}).', {
                count: formDuplicates.length,
                amount: formatMoney(formDuplicates.reduce((s, d) => s + d.amount, 0), locale),
              })}
            </span>
          )}
        </label>
        <label className="field"><span>{t('Note')}</span><input value={form.note} onChange={(e)=>setForm((c)=>({...c,note:e.target.value}))} /></label>
        <div className="field" style={{alignSelf:'end'}}>
          <span>&nbsp;</span>
          <div className="action-row"><button className="button button-primary" disabled={busy} type="submit">{editing ? t('Save expense') : t('Add expense')}</button>{editing && <button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm(empty());}}>{t('Cancel')}</button>}</div>
        </div>
      </form>

      <p className="field-hint" style={{ margin: '0.75rem 0 0' }}>
        {t('Costs & expenses share one category catalog. Linking an expense to a booking with the same cost category may double count.')}
      </p>

      <div className="fin-kpi-strip" style={{ marginTop: '0.75rem' }} aria-label={t('Expense totals')}>
        <article className="fin-kpi">
          <span className="fin-kpi-label">{t('Total expenses')}</span>
          <strong className="fin-kpi-value">{formatMoney(totalAmount, locale)}</strong>
          <span className="fin-kpi-hint">{t('{count} records', { count: filteredItems.length })}</span>
        </article>
        {topCategories.map(([categoryId, amount]) => (
          <article className="fin-kpi" key={categoryId}>
            <span className="fin-kpi-label">{catLabel(categoryId)}</span>
            <strong className="fin-kpi-value">{formatMoney(amount, locale)}</strong>
            <span className="fin-kpi-hint">{t('Category total')}</span>
          </article>
        ))}
      </div>

      {duplicateRows.length > 0 && (
        <p className="feedback feedback-warn" role="status">
          {t('Potential duplicates: {count} linked expense(s) match a booking cost or another linked expense. Review in Profit reports.', { count: duplicateRows.length })}
        </p>
      )}

      <div style={{marginTop:'1rem'}} />
      {form.propertyId && (
        <div className="action-row" style={{ marginBottom: '0.75rem', alignItems: 'center' }}>
          <p className="feedback" role="status" style={{ margin: 0 }}>
            {t('Showing expenses for {property}.', { property: selectedPropertyName })}
          </p>
          {!editing && (
            <button type="button" className="button button-muted" onClick={() => setForm((c) => ({ ...c, propertyId: '', bookingId: '' }))}>
              {t('Show all')}
            </button>
          )}
        </div>
      )}
      <div className="report-table-wrap" role="region" aria-label={t('Expenses table')} tabIndex="0">
        <table className="report-table report-table-stack"><thead><tr><th>{t('Date')}</th><th>{t('Property')}</th><th>{t('Category')}</th><th className="num">{t('Amount')}</th><th>{t('Vendor')}</th><th>{t('Linked booking')}</th><th>{t('Note')}</th><th>{t('Actions')}</th></tr></thead>
        <tbody>{filteredItems.map((item)=>{
          const isDuplicate = duplicateBookingCosts(item, bookings, items).length > 0;
          return (<tr key={item.id}>
            <td data-label={t('Date')}>{item.expenseDate}</td>
            <td data-label={t('Property')}>{propName(item.propertyId)}</td>
            <td data-label={t('Category')}>{catLabel(item.categoryId)}</td>
            <td data-label={t('Amount')} className="num">{formatMoney(Number(item.amount)||0, locale)}</td>
            <td data-label={t('Vendor')}>{item.vendor||'—'}</td>
            <td data-label={t('Linked booking')}>{linkedBookingCell(item.bookingId)}{isDuplicate && <span className="status-badge status-badge-warn" style={{ marginLeft: 6 }}>{t('Potential duplicate')}</span>}</td>
            <td data-label={t('Note')}>{item.note||'—'}</td>
            <td data-label={t('Actions')}><div className="action-row"><button type="button" className="button button-muted" onClick={()=>{clearFeedback(); setForm({ ...item, amount: item.amount ?? '', vendor:item.vendor||'', note:item.note||'', categoryId:item.categoryId||'', bookingId:item.bookingId||'' });}}>{t('Edit')}</button><button type="button" className="button button-danger" onClick={()=>setConfirmDelete(item)}>{t('Delete')}</button></div></td>
          </tr>);
        })}
        {filteredItems.length===0 && <tr><td colSpan="8" className="report-empty-row">{items.length === 0 ? t('No expenses yet.') : t('No expenses for this property.')}</td></tr>}</tbody>
        {filteredItems.length > 0 && (
          <tfoot><tr>
            <th scope="row" colSpan="3" data-label={t('Total')}>{t('Total')}</th>
            <td data-label={t('Amount')} className="num">{formatMoney(totalAmount, locale)}</td>
            <td colSpan="4" />
          </tr></tfoot>
        )}
        </table>
      </div>
      <ConfirmDialog title={t('Delete expense')} message={confirmDelete ? t('Delete this expense?') : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={doDelete} onCancel={()=>setConfirmDelete(null)} />
    </section>
  );
}
