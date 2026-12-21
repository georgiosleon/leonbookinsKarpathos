import { useEffect, useMemo, useState } from 'react';
import { getBookingMode, resourcesForMode } from '../bookingConfig.js';
import {
  fetchBookingAgencies,
  fetchBookings,
  fetchCustomerTypes,
  fetchResources,
  bookingPdfUrl,
  isAuthRedirectError,
  logout,
  fetchProfitReport,
  fetchStrDeclarationReport,
  fetchClimateFeeReport,
  downloadReportPdf,
} from '../bookingApi.js';
import { selectBookingsForReport, summarizeBookings } from '../reportLogic.js';

import { formatMoney, useLanguage } from '../i18n.jsx';

import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function currentMonthRange() {
  const today = new Date();
  const formatLocalDate = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  return {
    startDate: formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)),
    endDate: formatLocalDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  };
}

function formatBookingDate(value, locale) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value ?? '');
  if (!match) return value ?? '';
  const [, day, month, year] = match;
  return new Intl.DateTimeFormat(locale).format(new Date(Number(year), Number(month) - 1, Number(day)));
}

export function ReportsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const baseMode = useMemo(() => {
    const requestedMode = new URLSearchParams(window.location.search).get('type');
    return getBookingMode(requestedMode, allowedResourceTypes);
  }, [allowedResourceTypes]);
  const [bookings, setBookings] = useState([]);
  const [resources, setResources] = useState([]);
  const [customerTypes, setCustomerTypes] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [range, setRange] = useState(currentMonthRange);
  const [agencyFilter, setAgencyFilter] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [reportSection, setReportSection] = useState('bookings');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { language, locale, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const canAccessReports = isAdmin;

  function showError(message) {
    setError(message);
  }

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (userLoading) return undefined;
    if (!canAccessReports) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    Promise.all([fetchBookings(), fetchResources(), fetchCustomerTypes(), fetchBookingAgencies()])
      .then(([data, resourceData, customerTypeData, agencyData]) => {
        if (active) {
          setBookings(data);
          setResources(resourceData);
          setCustomerTypes(customerTypeData);
          setAgencies(agencyData);
        }
      })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load booking data: {error}', { error: requestError.message }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [t, userLoading, canAccessReports]);

  const mode = useMemo(() => ({
    ...baseMode,
    resources: resourcesForMode(resources, baseMode),
    agencies: agencies.length
      ? agencies.map((a) => ({ id: a.id, text: a.name, active: a.active !== false, displayOrder: a.displayOrder ?? null }))
      : baseMode.agencies,
  }), [baseMode, resources, agencies]);

  const filteredBookings = useMemo(
    () => selectBookingsForReport(bookings, mode, range.startDate, range.endDate, customerTypeFilter, agencyFilter, nameFilter, paymentStatusFilter),
    [bookings, mode, range, customerTypeFilter, agencyFilter, nameFilter, paymentStatusFilter],
  );
  const summary = useMemo(
    () => summarizeBookings(filteredBookings, mode),
    [filteredBookings, mode],
  );


  function updateRange(field, value) {
    setRange((current) => ({ ...current, [field]: value }));
  }

  function clearFilters() {
    setRange(currentMonthRange());
    setAgencyFilter('');
    setCustomerTypeFilter('');
    setNameFilter('');
    setPaymentStatusFilter('');
  }



  async function handleLogout() {
    showError('');
    try {
      await logout();
    } catch (requestError) {
      showError(t('Could not sign out: {error}', { error: requestError.message }));
    }
  }

  const reportQueryIsValid = range.startDate && range.endDate && range.startDate <= range.endDate;
  const reportRangeInvalid = Boolean(range.startDate && range.endDate && range.startDate > range.endDate);
  const pdfUrl = reportQueryIsValid
    ? bookingPdfUrl(range.startDate, range.endDate, language, mode.id, { agency: agencyFilter, customerTypeId: customerTypeFilter, name: nameFilter, paymentStatus: paymentStatusFilter })
    : undefined;

  if (userLoading) {
    return (
      <main className="app-shell">
        <p className="feedback" role="status">{t('Loading booking data…')}</p>
      </main>
    );
  }

  if (!canAccessReports) {
    return (
      <main className="app-shell">
        <AppHeader
          currentPage="reports"
          modeId={mode.id}
          isAdmin={isAdmin}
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
        currentPage="reports"
        modeId={mode.id}
        isAdmin={isAdmin}
        canAccessReports={canAccessReports}
        currentUser={currentUser}
        onLogout={handleLogout}
        allowedResourceTypes={allowedResourceTypes}
      />

      <PageHelp pageId="reports" />

      <div className="toolbar" aria-label={t('Reports sections')} style={{ marginBottom: '1rem' }}>
        {[{id:'bookings', label:t('Bookings report')}, {id:'profit', label:t('Profit reports')}, {id:'compliance', label:t('Compliance reports')}].map((item) => (
          <button key={item.id} type="button" className={`button ${reportSection===item.id ? 'button-primary' : 'button-muted'}`} onClick={()=>setReportSection(item.id)} aria-pressed={reportSection===item.id}>
            {item.label}
          </button>
        ))}
      </div>

      {reportSection === 'bookings' && (<>
      <section className="panel" aria-label={t('Report period')}>
        <div className="panel-heading">
          <div />
          <div className="report-actions">
            <button type="button" className="button button-muted" onClick={clearFilters}>{t('Clear filters')}</button>
            {pdfUrl && (
              <a className="button button-primary" href={pdfUrl}>
                {t('Export PDF')}
              </a>
            )}
          </div>
        </div>

        {reportRangeInvalid && <p className="feedback feedback-error" role="alert">{t('From date must be before or equal to To date.')}</p>}
        <div className="report-filters">
          <label className="field">
            <span>{t('From')}</span>
            <input
              type="date"
              value={range.startDate}
              onChange={(event) => updateRange('startDate', event.target.value)}
            />
          </label>
          <label className="field">
            <span>{t('To')}</span>
            <input
              type="date"
              value={range.endDate}
              min={range.startDate || undefined}
              onChange={(event) => updateRange('endDate', event.target.value)}
            />
          </label>
          <label className="field">
            <span>{t('Agency')}</span>
            <select value={agencyFilter} onChange={(event) => setAgencyFilter(event.target.value)}>
              <option value="">{t('All')}</option>
              <option value="__none__">{t('Unspecified')}</option>
              {(() => {
                const active = mode.agencies.filter((a) => a.active !== false);
                const selectedMissing = agencyFilter && agencyFilter !== '__none__' && !active.some((a) => a.id === agencyFilter);
                const selectedItem = selectedMissing ? (mode.agencies.find((a) => a.id === agencyFilter) || { id: agencyFilter, text: agencyFilter }) : null;
                const options = selectedItem ? [selectedItem, ...active] : active;
                return options.map(({ id, text }) => <option key={id} value={id}>{t(text)}</option>);
              })()}
            </select>
          </label>
          <label className="field">
            <span>{t('Customer type')}</span>
            <select value={customerTypeFilter} onChange={(event) => setCustomerTypeFilter(event.target.value)}>
              <option value="">{t('All')}</option>
              <option value="__none__">{t('Unspecified')}</option>
              {customerTypes.map((ct) => <option key={ct.id} value={ct.id}>{ct.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{t('Payment status')}</span>
            <select value={paymentStatusFilter} onChange={(event) => setPaymentStatusFilter(event.target.value)}>
              <option value="">{t('All')}</option>
              <option value="unpaid">{t('Unpaid')}</option>
              <option value="partial">{t('Partially paid')}</option>
              <option value="paid">{t('Paid in full')}</option>
            </select>
          </label>
          <label className="field">
            <span>{t('Name / phone / email')}</span>
            <input
              type="search"
              value={nameFilter}
              onChange={(event) => setNameFilter(event.target.value)}
              placeholder={t('Search name, phone or email…')}
            />
          </label>
        </div>

        {loading && <p className="feedback" role="status">{t('Loading booking data…')}</p>}
      </section>

      {!loading && !error && (
        <>
          <section className="report-summary-grid" aria-label={t('Period totals')}>
            <SummaryCard label={t('Bookings')} value={summary.totalBookings} detail={t('{count} active/paid bookings', { count: summary.activeBookings })} />
            <SummaryCard label={t('Cancelled bookings')} value={summary.cancelledBookings} detail={t('Excluded from financial totals')} />
            <SummaryCard label={t('Guests')} value={summary.guests} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Nights')} value={summary.nights} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Total charged')} value={formatMoney(summary.charge, locale)} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Received')} value={formatMoney(summary.received, locale)} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Rental tax (€)')} value={formatMoney(summary.rentalTax, locale)} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Rental subtotal (€)')} value={formatMoney((Number(summary.charge)||0)-(Number(summary.rentalTax)||0), locale)} detail={t('Total charged less rental tax')} />
            <SummaryCard label={t('Balance')} value={formatMoney(summary.balance, locale)} detail={t('Total charged less received and commission')} />
          </section>

          <SummaryTable
            title={t('By {resource}', { resource: t(mode.resourceLabel).toLocaleLowerCase(locale) })}
            note={t('Cancelled bookings are excluded from occupancy and financial totals.')}
            firstColumn={t(mode.resourceLabel)}
            rows={summary.resources}
            locale={locale}
            t={t}
          />

          <SummaryTable
            title={t('By agency')}
            note={t('Cancelled bookings are excluded from occupancy and financial totals.')}
            firstColumn={t('Agency')}
            rows={summaryByAgency(filteredBookings, mode, t)}
            locale={locale}
            t={t}
          />

          <SummaryTable
            title={t('By customer type')}
            note={t('Cancelled bookings are excluded from occupancy and financial totals.')}
            firstColumn={t('Customer type')}
            rows={summary.customerTypes.map((row) => ({
              ...row,
              name: row.id === '__none__' ? t('Unspecified') : row.name,
            }))}
            locale={locale}
            t={t}
          />

          <section className="panel" aria-labelledby="booking-list-heading">
            <details open>
              <summary className="panel-heading" style={{ cursor: 'pointer', listStyle: 'revert' }}>
                <div>
                  <h2 id="booking-list-heading" style={{ display: 'inline' }}>{t('Bookings in period')}</h2>
                  <p>{filteredBookings.length === 1
                    ? t('1 record by arrival date, including cancelled bookings.')
                    : t('{count} records by arrival date, including cancelled bookings.', { count: filteredBookings.length })}</p>
                </div>
              </summary>
            <div className="report-table-wrap" role="region" aria-label={t('Bookings report table')} tabIndex="0">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>{t('Status')}</th>
                    <th>{t('Arrival')}</th>
                    <th>{t('Departure')}</th>
                    <th>{t(mode.resourceLabel)}</th>
                    <th>{t('Name')}</th>
                    <th>{t('Agency')}</th>
                    <th>{t('Customer type')}</th>
                    <th>{t('Guests')}</th>
                    <th>{t('Nights')}</th>
                    <th>{t('Rental tax per night (€)')}</th>
                    <th>{t('Total charged')}</th>
                    <th>{t('Received')}</th>
                    <th>{t('Rental tax (€)')}</th>
                    <th>{t('Rental subtotal (€)')}</th>
                    <th>{t('Balance')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id} className={booking.status === 'cancelled' ? 'report-row-cancelled' : undefined}>
                      <td>{t(booking.status)}</td>
                      <td>{formatBookingDate(booking.startDate, locale)}</td>
                      <td>{formatBookingDate(booking.endDate, locale)}</td>
                      <td>{booking.roomName ?? booking.roomId}</td>
                      <td>{booking.name}</td>
                      <td>{t(mode.agencies.find((agency) => agency.id === booking.agency)?.text ?? booking.agency)}</td>
                      <td>{booking.customerTypeName || '—'}</td>
                      <td>{booking.numOfGuests ?? 0}</td>
                      <td>{booking.numOfNights ?? 0}</td>
                      <td>{formatMoney((Number(booking.numOfNights) || 0) > 0 ? (Number(booking.rentalTax) || 0) / (Number(booking.numOfNights) || 1) : 0, locale)}</td>
                      <td>{formatMoney(Number(booking.charge) || 0, locale)}</td>
                      <td>{formatMoney(Number(booking.received) || 0, locale)}</td>
                      <td>{formatMoney(Number(booking.rentalTax) || 0, locale)}</td>
                      <td>{formatMoney((Number(booking.charge)||0)-(Number(booking.rentalTax)||0), locale)}</td>
                      <td>{formatMoney(Number(booking.balance) || 0, locale)}</td>
                    </tr>
                  ))}
                  {filteredBookings.length === 0 && (
                    <tr>
                      <td colSpan="15" className="report-empty-row">{t('No bookings start in this period.')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            </details>
          </section>
        </>
      )}


      </>)}

      {reportSection === 'profit' && <FinancialReportsPanel locale={locale} t={t} mode="profit" />}
      {reportSection === 'compliance' && <FinancialReportsPanel locale={locale} t={t} mode="compliance" />}

      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
    </main>
  );
}




function FinancialReportsPanel({ locale, t, mode = 'profit' }) {
  const today = new Date();
  const [month, setMonth] = useState(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`);
  const [from, setFrom] = useState(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-01`);
  const [to, setTo] = useState(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(new Date(today.getFullYear(), today.getMonth()+1, 0).getDate()).padStart(2,'0')}`);
  const [profit, setProfit] = useState(null);
  const [str, setStr] = useState(null);
  const [climate, setClimate] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const isProfit = mode === 'profit';

  async function load() {
    // Cleared date/month inputs would otherwise be sent to the backend and
    // rejected with a 400, blanking panels unrelated to the changed filter.
    if (isProfit ? !from || !to : !month) {
      setErr(isProfit ? t('Select a period.') : t('Select a month.'));
      setProfit(null); setStr(null); setClimate(null);
      return;
    }
    setBusy(true); setErr('');
    // Only fetch the reports for the visible tab, and load each independently
    // so one failing endpoint cannot hide the other's data.
    const jobs = isProfit
      ? [['profit', fetchProfitReport(from, to)]]
      : [['str', fetchStrDeclarationReport(month)], ['climate', fetchClimateFeeReport(month)]];
    const results = await Promise.allSettled(jobs.map(([, promise]) => promise));
    const messages = [];
    results.forEach((result, i) => {
      const key = jobs[i][0];
      const setter = key === 'profit' ? setProfit : key === 'str' ? setStr : setClimate;
      if (result.status === 'fulfilled') setter(result.value);
      else { setter(null); messages.push(result.reason?.message || String(result.reason)); }
    });
    if (messages.length) setErr(messages.join(' '));
    setBusy(false);
  }

  async function exportPdf(url, filename) {
    setErr('');
    try { await downloadReportPdf(url, filename); }
    catch (e) { setErr(e.message); }
  }

  useEffect(() => { load(); }, [from, to, month, mode]); // eslint-disable-line

  const money = (v) => formatMoney(Number(v)||0, locale);
  return (
    <section className="panel" aria-label={isProfit ? t('Profit reports') : t('Compliance reports')}>
      <div className="panel-heading"><div><h2>{isProfit ? t('Profit reports') : t('Compliance reports')}</h2><p>{isProfit ? t('Profit summary and profit estimate (estimates for accountant handoff).') : t('AADE STR declarations and climate resilience fee (estimates for accountant handoff).')}</p></div>
        <div className="report-actions"><button type="button" className="button button-muted" onClick={load} disabled={busy}>{t('Refresh')}</button></div>
      </div>
      {busy && <p className="feedback" role="status">{t('Loading...')}</p>}
      {err && <p className="feedback feedback-error" role="alert">{err}</p>}
      <div className="report-filters">
        {isProfit && (<>
          <label className="field"><span>{t('Profit from')}</span><input type="date" value={from} onChange={(e)=>{ const v=e.target.value; setFrom(v); if (to && v && v>to) setTo(v); }} /></label>
          <label className="field"><span>{t('Profit to')}</span><input type="date" min={from||undefined} value={to} onChange={(e)=>{ const v=e.target.value; setTo(v); if (from && v && v<from) setFrom(v); }} /></label>
        </>)}
        {!isProfit && (
          <label className="field">
            <span>{t('Month (AADE / climate fee)')}</span>
            <div className="month-picker">
              <select
                aria-label={t('Month')}
                value={month.slice(5, 7)}
                onChange={(e) => setMonth(`${month.slice(0, 4)}-${e.target.value}`)}
              >
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                  <option key={m} value={m}>
                    {new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, Number(m) - 1, 1))}
                  </option>
                ))}
              </select>
              <input
                aria-label={t('Year')}
                type="number"
                min="2000"
                max="2100"
                step="1"
                value={month.slice(0, 4)}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  if (Number.isInteger(y) && y >= 2000 && y <= 2100) setMonth(`${String(y)}-${month.slice(5, 7)}`);
                }}
              />
            </div>
          </label>
        )}
      </div>

      {isProfit && profit && (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Profit summary')}</h3><p>{t('Gross rent minus commission, climate fee (pass-through), and owner expenses.')}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/profit/pdf?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, `profit-${from}-${to}.pdf`)}>{t('Export PDF')}</button></div>
          <div className="report-summary-grid" style={{marginTop:'0.5rem'}}>
            <SummaryCard label={t('Gross charged (incl. climate fee)')} value={money(profit.grossRent)} detail={t('Active/paid bookings')} />
            <SummaryCard label={t('Commission')} value={money(profit.commission)} detail={t('Active/paid bookings')} />
            <SummaryCard label={t('Climate fee (pass-through)')} value={money(profit.climateFeePassThrough)} detail={t('Collected/remitted separately')} />
            <SummaryCard label={t('Owner expenses')} value={money(profit.ownerExpenses)} detail={t('Expense records')} />
            <SummaryCard label={t('Net before owner tax')} value={money(profit.netBeforeOwnerTax)} detail={t('Gross − commission − expenses')} />
          </div>
          <div className="report-table-wrap" role="region" aria-label={t('Profit by property')} tabIndex="0">
            <table className="report-table"><thead><tr><th>{t('Property')}</th><th>{t('Bookings')}</th><th>{t('Nights')}</th><th>{t('Gross charged (incl. climate fee)')}</th><th>{t('Commission')}</th><th>{t('Climate fee')}</th><th>{t('Expenses')}</th><th>{t('Net before owner tax')}</th></tr></thead>
            <tbody>{(profit.rows||[]).map((r)=>(<tr key={r.propertyId}><th scope="row">{r.propertyName}</th><td>{r.bookings}</td><td>{r.nights}</td><td>{money(r.grossRent)}</td><td>{money(r.commission)}</td><td>{money(r.climateFeePassThrough)}</td><td>{money(r.ownerExpenses)}</td><td>{money(r.netBeforeOwnerTax)}</td></tr>))}
            {(!profit.rows||profit.rows.length===0) && <tr><td colSpan="8" className="report-empty-row">{t('No data for this period.')}</td></tr>}</tbody></table>
          </div>
          {(profit.expensesByCategory || []).length > 0 && (
            <div style={{marginTop:'1rem'}}>
              <h4 style={{marginBottom:'0.5rem'}}>{t('Expenses by category')}</h4>
              <div className="report-table-wrap" role="region" aria-label={t('Expenses')} tabIndex="0">
                <table className="report-table">
                  <thead><tr><th>{t('Category')}</th><th>{t('Amount')}</th></tr></thead>
                  <tbody>{profit.expensesByCategory.map((r) => (
                    <tr key={r.categoryId || 'uncategorized'}><td>{r.categoryName || t('Unspecified')}</td><td>{money(r.amount)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
        </details>
      )}

      {!isProfit && str && (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('AADE STR declarations (departure month)')}</h3><p>{t('Due by {date}. Total rent: {total}', { date: str.dueDate, total: money(str.totalGrossRent) })}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/str-declarations/pdf?month=${encodeURIComponent(month)}`, `str-declarations-${month}.pdf`)}>{t('Export PDF')}</button></div>
          <div className="report-table-wrap" role="region" aria-label={t('AADE STR declarations table')} tabIndex="0">
            <table className="report-table"><thead><tr><th>{t('Property')}</th><th>{t('AMA')}</th><th>{t('Guest')}</th><th>{t('ID/Passport')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th>{t('Nights')}</th><th>{t('Gross rent')}</th><th>{t('Status')}</th><th>{t('Warnings')}</th></tr></thead>
            <tbody>{(str.rows||[]).map((r)=>(<tr key={r.bookingId}><td>{r.propertyName}</td><td>{r.amaNumber||'—'}</td><td>{r.guestName}</td><td>{r.guestId||'—'}</td><td>{r.checkIn}</td><td>{r.checkOut}</td><td>{r.nights}</td><td>{money(r.grossRent)}</td><td>{r.status||'—'}</td><td>{r.warnings || '—'}</td></tr>))}
            {(!str.rows||str.rows.length===0) && <tr><td colSpan="10" className="report-empty-row">{t('No departures in this month.')}</td></tr>}</tbody></table>
          </div>
        </details>
      )}

      {!isProfit && climate && (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Climate resilience fee (monthly)')}</h3><p>{t('Due by {date}. Nights: {nights}. Total: {total}', { date: climate.dueDate, nights: climate.nightsInMonth, total: money(climate.totalFee) })}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/climate-fee/pdf?month=${encodeURIComponent(month)}`, `climate-fee-${month}.pdf`)}>{t('Export PDF')}</button></div>
          <div className="report-table-wrap" role="region" aria-label={t('Climate fee table')} tabIndex="0">
            <table className="report-table"><thead><tr><th>{t('Property')}</th><th>{t('Type')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th>{t('Nights in month')}</th><th>{t('Nightly rate')}</th><th>{t('Fee amount')}</th></tr></thead>
            <tbody>{(climate.rows||[]).map((r,i)=>(<tr key={r.bookingId+'-'+i}><td>{r.propertyName}</td><td>{r.climateFeeType}</td><td>{r.checkIn}</td><td>{r.checkOut}</td><td>{r.nightsInMonth}</td><td>{money(r.nightlyRate)}</td><td>{money(r.feeAmount)}</td></tr>))}
            {(!climate.rows||climate.rows.length===0) && <tr><td colSpan="7" className="report-empty-row">{t('No climate-fee nights in this month.')}</td></tr>}</tbody></table>
          </div>
        </details>
      )}

    </section>
  );
}
function SummaryCard({ label, value, detail }) {
  return (
    <article className="report-summary-card">
      <h2>{label}</h2>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

function isBookable(status) {
  return status === 'active' || status === 'paid';
}

function summaryByAgency(bookings, mode, t) {
  const bookable = bookings.filter((b) => isBookable(b.status));
  const groups = new Map();
  for (const b of bookable) {
    const id = b.agency || '__none__';
    const label = id === '__none__' ? t('Unspecified') : t(mode.agencies.find((a) => a.id === id)?.text ?? id);
    const existing = groups.get(id) || { id, name: label, bookings: 0, guests: 0, nights: 0, charge: 0, received: 0, commission: 0, rentalTax: 0, balance: 0 };
    existing.bookings += 1;
    existing.guests += Number(b.numOfGuests) || 0;
    existing.nights += Number(b.numOfNights) || 0;
    existing.charge += Number(b.charge) || 0;
    existing.received += Number(b.received) || 0;
    existing.commission += Number(b.commission) || 0;
    existing.rentalTax += Number(b.rentalTax) || 0;
    existing.balance += Number(b.balance) || 0;
    groups.set(id, existing);
  }
  return Array.from(groups.values()).sort((l, r) => {
    if (l.id === '__none__') return 1;
    if (r.id === '__none__') return -1;
    return String(l.name).localeCompare(String(r.name));
  });
}

function SummaryTable({ title, note, firstColumn, rows, locale, t }) {
  const totals = rows.reduce((acc, row) => ({
    bookings: acc.bookings + (Number(row.bookings) || 0),
    guests: acc.guests + (Number(row.guests) || 0),
    nights: acc.nights + (Number(row.nights) || 0),
    charge: acc.charge + (Number(row.charge) || 0),
    received: acc.received + (Number(row.received) || 0),
    commission: acc.commission + (Number(row.commission) || 0),
    rentalTax: acc.rentalTax + (Number(row.rentalTax) || 0),
    balance: acc.balance + (Number(row.balance) || 0),
  }), { bookings: 0, guests: 0, nights: 0, charge: 0, received: 0, commission: 0, rentalTax: 0, balance: 0 });
  const money = (v) => formatMoney(v, locale);
  return (
    <section className="panel" aria-labelledby={`${title}-heading`}>
      <details open>
        <summary className="panel-heading" style={{ cursor: 'pointer', listStyle: 'revert' }}>
          <div>
            <h2 id={`${title}-heading`} style={{ display: 'inline' }}>{title}</h2>
            <p>{note}</p>
          </div>
        </summary>
        <div className="report-table-wrap" role="region" aria-label={title} tabIndex="0">
          <table className="report-table">
            <thead>
              <tr>
                <th>{firstColumn}</th>
                <th>{t('Bookings')}</th>
                <th>{t('Guests')}</th>
                <th>{t('Nights')}</th>
                <th>{t('Total charged')}</th>
                <th>{t('Received')}</th>
                <th>{t('Commission')}</th>
                <th>{t('Rental tax (€)')}</th>
                <th>{t('Rental subtotal (€)')}</th>
                <th>{t('Balance')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.name}</th>
                  <td>{row.bookings}</td>
                  <td>{row.guests}</td>
                  <td>{row.nights}</td>
                  <td>{money(row.charge)}</td>
                  <td>{money(row.received)}</td>
                  <td>{money(row.commission ?? 0)}</td>
                  <td>{money(row.rentalTax)}</td>
                  <td>{money((Number(row.charge)||0)-(Number(row.rentalTax)||0))}</td>
                  <td>{money(row.balance)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan="10" className="report-empty-row">{t('No bookings start in this period.')}</td></tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row">{t('Total')}</th>
                  <td>{totals.bookings}</td>
                  <td>{totals.guests}</td>
                  <td>{totals.nights}</td>
                  <td>{money(totals.charge)}</td>
                  <td>{money(totals.received)}</td>
                  <td>{money(totals.commission)}</td>
                  <td>{money(totals.rentalTax)}</td>
                  <td>{money(totals.charge - totals.rentalTax)}</td>
                  <td>{money(totals.balance)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </details>
    </section>
  );
}
