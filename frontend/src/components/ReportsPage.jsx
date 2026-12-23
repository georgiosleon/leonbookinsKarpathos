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

function stored(key, fallback) {
  try { const v = window.localStorage.getItem(key); return v == null || v === '' ? fallback : v; } catch { return fallback; }
}
function store(key, value) {
  try { if (value == null || value === '') window.localStorage.removeItem(key); else window.localStorage.setItem(key, value); } catch {}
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
  const [range, setRange] = useState(() => {
    const d = currentMonthRange();
    return { startDate: stored('reports.range.start', d.startDate), endDate: stored('reports.range.end', d.endDate) };
  });
  const [agencyFilter, setAgencyFilter] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [reportSection, setReportSection] = useState(() => stored('reports.section', 'bookings'));
  useEffect(() => { store('reports.section', reportSection); }, [reportSection]);
  useEffect(() => { store('reports.range.start', range.startDate); store('reports.range.end', range.endDate); }, [range.startDate, range.endDate]);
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
      <div className="print-only" style={{ marginBottom: '12px' }}>
        <strong>{t('Reports')}</strong> — {t(reportSection === 'profit' ? 'Profit reports' : reportSection === 'compliance' ? 'Compliance reports' : 'Bookings report')} — {range.startDate} → {range.endDate}
      </div>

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
              {customerTypes.map((ct) => <option key={ct.id} value={ct.id}>{ct.emoji ? `${ct.emoji} ${ct.name}` : ct.name}</option>)}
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
          <div className="panel" style={{padding:'12px 14px', background:'var(--app-surface-2, #f7f9fc)'}}>
            <p style={{margin:'0 0 6px', fontWeight:700}}>{t('How to read this report')}</p>
            <p style={{margin:0, fontSize:'0.95rem'}}>
              {t('Balance')} = {t('Gross total')} − {t('Received')}
            </p>
            <p className="field-hint" style={{margin:'8px 0 0'}}>
              {t('Financial totals exclude cancelled/closed bookings. Pass-throughs and booking costs are shown in booking financials and Profit/P&L.')}
            </p>
          </div>

          <section className="report-summary-grid" aria-label={t('Period totals')}>
            <SummaryCard label={t('Bookings')} value={summary.totalBookings} detail={t('{count} active/paid', { count: summary.activeBookings })} />
            <SummaryCard label={t('Nights')} value={summary.nights} detail={t('Active and paid bookings')} />
            <SummaryCard label={t('Gross total')} value={formatMoney(summary.grossTotal, locale)} detail={t('Active/paid bookings')} />
            <SummaryCard label={t('Received')} value={formatMoney(summary.receivedTotal, locale)} detail={t('Payments received')} />
            <SummaryCard label={t('Outstanding balance')} value={formatMoney(summary.balance, locale)} detail={t('Gross total - received')} />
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
                    <th>{t('Arrival')}</th>
                    <th>{t('Departure')}</th>
                    <th>{t(mode.resourceLabel)}</th>
                    <th>{t('Name')}</th>
                    <th>{t('Agency')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Gross total')}</th>
                    <th>{t('Received')}</th>
                    <th>{t('Balance')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id} className={booking.status === 'cancelled' ? 'report-row-cancelled' : undefined}>
                      <td>{formatBookingDate(booking.startDate, locale)}</td>
                      <td>{formatBookingDate(booking.endDate, locale)}</td>
                      <td>{booking.roomName ?? booking.roomId}</td>
                      <td>{booking.name}</td>
                      <td>{t(mode.agencies.find((agency) => agency.id === booking.agency)?.text ?? booking.agency)}</td>
                      <td>{t(booking.status)}</td>
                      <td>{formatMoney(Number(booking.grossTotal) || 0, locale)}</td>
                      <td>{formatMoney(Number(booking.receivedTotal) || 0, locale)}</td>
                      <td>{formatMoney(Number(booking.balance) || 0, locale)}</td>
                    </tr>
                  ))}
                  {filteredBookings.length > 0 && (
                    <tr style={{fontWeight:700, borderTop:'2px solid #cbd5e1'}}>
                      <td colSpan="6">{t('Total (excluding cancelled)')}</td>
                      <td>{formatMoney(summary.grossTotal, locale)}</td>
                      <td>{formatMoney(summary.receivedTotal, locale)}</td>
                      <td>{formatMoney(summary.balance, locale)}</td>
                    </tr>
                  )}
                  {filteredBookings.length === 0 && (
                    <tr>
                      <td colSpan="9" className="report-empty-row">{t('No bookings start in this period.')}</td>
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
  const [month, setMonth] = useState(stored('reports.month', `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`));
  const [from, setFrom] = useState(stored('reports.profit.from', `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-01`));
  const [to, setTo] = useState(stored('reports.profit.to', `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(new Date(today.getFullYear(), today.getMonth()+1, 0).getDate()).padStart(2,'0')}`));

  useEffect(() => { store('reports.month', month); }, [month]);
  useEffect(() => { store('reports.profit.from', from); store('reports.profit.to', to); }, [from, to]);
  const [profit, setProfit] = useState(null);
  const [str, setStr] = useState(null);
  const [climate, setClimate] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [warningsOnly, setWarningsOnly] = useState(false);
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
                value={month ? month.slice(5, 7) : '01'}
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
                value={month ? month.slice(0, 4) : ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') { setMonth(''); return; }
                  const y = Number(raw);
                  if (Number.isInteger(y) && y >= 2000 && y <= 2100) setMonth(`${String(y)}-${(month && month.slice(5, 7)) || '01'}`);
                }}
              />
            </div>
          </label>
        )}
      </div>

      {isProfit && profit && (() => {
        const checks = profit.checks || null;
        const climateMismatch = checks && Math.abs(Number(checks.climateFeeDifference) || 0) > 0.005;
        const hasDuplicates = checks && Number(checks.duplicateLinkedExpenses) > 0;
        return (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Profit summary')}</h3><p>{t('Understand how gross total becomes net before tax.')}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/profit/pdf?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, `profit-${from}-${to}.pdf`)}>{t('Export PDF')}</button></div>

          <div className="panel" style={{marginTop:'0.75rem', padding:'12px 14px', background:'var(--app-surface-2, #f7f9fc)'}}>
            <p style={{margin:'0 0 6px', fontWeight:700}}>{t('Money flow')}</p>
            <p style={{margin:0, fontSize:'0.95rem'}}>
              {t('Gross total')} <strong>{money(profit.grossRent)}</strong>
              {' − '}{t('Climate fee (pass-through)')} <strong>{money(profit.climateFeePassThrough)}</strong>
              {' − '}{t('Other pass-throughs')} <strong>{money(profit.otherPassThroughs)}</strong>
              {' − '}{t('Booking costs')} <strong>{money(profit.commission)}</strong>
              {' − '}{t('Property expenses')} <strong>{money(profit.ownerExpenses)}</strong>
              {' = '}{t('Net before tax')} <strong>{money(profit.netBeforeOwnerTax)}</strong>
            </p>
            <p className="field-hint" style={{margin:'8px 0 0'}}>
              {t('Period basis: bookings by arrival date; expenses by expense date; climate fee report by stay nights in month. Pass-throughs are collected from guests and remitted separately.')}
            </p>
          </div>

          <div className="report-summary-grid" style={{marginTop:'0.75rem'}}>
            <SummaryCard label={t('Gross total')} value={money(profit.grossRent)} detail={t('Total charged (incl. pass-throughs)')} />
            <SummaryCard label={t('Booking costs')} value={money(profit.commission)} detail={t('Per-booking costs (commission, cleaning, etc.)')} />
            <SummaryCard label={t('Climate fee (pass-through)')} value={money(profit.climateFeePassThrough)} detail={t('Statutory climate fee collected')} />
            <SummaryCard label={t('Other pass-throughs')} value={money(profit.otherPassThroughs)} detail={t('Other collected & remitted lines')} />
            <SummaryCard label={t('Property expenses')} value={money(profit.ownerExpenses)} detail={t('From Expenses page')} />
            <SummaryCard label={t('Net before tax')} value={money(profit.netBeforeOwnerTax)} detail={t('Gross - pass-throughs - booking costs - property expenses')} />
          </div>

          {checks && (
            <div className="fin-checks" aria-label={t('Financial checks')}>
              <div className="fin-checks-head">
                <h4>{t('Financial checks')}</h4>
                <span className="field-hint">{t('Reconciles pass-throughs with climate fee rules and flags duplicated costs.')}</span>
              </div>
              <div className="fin-checks-grid">
                <div className="fin-check-item">
                  <span>{t('Climate fee expected (rules)')}</span>
                  <strong>{money(checks.climateFeeExpected)}</strong>
                  <small>{t('Nights of bookings arriving in this period')}</small>
                </div>
                <div className="fin-check-item">
                  <span>{t('Climate fee collected (booking lines)')}</span>
                  <strong>{money(checks.climateFeeCollected)}</strong>
                  <small>{t('Pass-through lines named Climate fee')}</small>
                </div>
                <div className="fin-check-item">
                  <span>{t('Climate fee difference')}</span>
                  <strong>{money(checks.climateFeeDifference)}</strong>
                  <small>{climateMismatch ? t('Check auto-calc on bookings') : t('Matches configured rules')}</small>
                </div>
                {checks.climateFeeReportTotal != null && (
                  <div className="fin-check-item">
                    <span>{t('Monthly climate fee report')}</span>
                    <strong>{money(checks.climateFeeReportTotal)}</strong>
                    <small>{t('Includes stays crossing in from earlier months')}</small>
                  </div>
                )}
                <div className="fin-check-item">
                  <span>{t('Potential duplicate linked expenses')}</span>
                  <strong>{checks.duplicateLinkedExpenses} ({money(checks.duplicateLinkedExpensesAmount)})</strong>
                  <small>{hasDuplicates ? t('Review Expenses linked to bookings') : t('No duplicate booking costs detected')}</small>
                </div>
              </div>
              {(climateMismatch || hasDuplicates) ? (
                <p className="feedback feedback-warn" role="status" style={{margin:'8px 0 0'}}>
                  {t('Financial checks found items to review: {climate} climate fee difference, {count} possible duplicate linked expense(s).', {
                    climate: money(checks.climateFeeDifference), count: checks.duplicateLinkedExpenses,
                  })}
                </p>
              ) : (
                <p className="fin-check-ok" style={{margin:'8px 0 0'}}>✓ {t('No financial discrepancies detected.')}</p>
              )}
            </div>
          )}

          <div className="report-table-wrap" role="region" aria-label={t('Profit by property')} tabIndex="0">
            <table className="report-table report-table-stack"><thead><tr><th>{t('Property')}</th><th className="num">{t('Bookings')}</th><th className="num">{t('Nights')}</th><th className="num">{t('Gross total')}</th><th className="num">{t('Climate fee (pass-through)')}</th><th className="num">{t('Other pass-throughs')}</th><th className="num">{t('Booking costs')}</th><th className="num">{t('Property expenses')}</th><th className="num">{t('Net before tax')}</th></tr></thead>
            <tbody>
              {(profit.rows||[]).map((r)=>(<tr key={r.propertyId}><th scope="row" data-label={t('Property')}>{r.propertyName}</th><td data-label={t('Bookings')} className="num">{r.bookings}</td><td data-label={t('Nights')} className="num">{r.nights}</td><td data-label={t('Gross total')} className="num">{money(r.grossRent)}</td><td data-label={t('Climate fee (pass-through)')} className="num">{money(r.climateFeePassThrough)}</td><td data-label={t('Other pass-throughs')} className="num">{money(r.otherPassThroughs)}</td><td data-label={t('Booking costs')} className="num">{money(r.commission)}</td><td data-label={t('Property expenses')} className="num">{money(r.ownerExpenses)}</td><td data-label={t('Net before tax')} className="num">{money(r.netBeforeOwnerTax)}</td></tr>))}
              {(profit.rows||[]).length > 0 && (
                <tr style={{fontWeight:700, borderTop:'2px solid #cbd5e1'}}>
                  <th scope="row" data-label={t('Property')}>{t('Total')}</th>
                  <td data-label={t('Bookings')} className="num">{(profit.rows||[]).reduce((s,r)=>s+Number(r.bookings||0),0)}</td>
                  <td data-label={t('Nights')} className="num">{(profit.rows||[]).reduce((s,r)=>s+Number(r.nights||0),0)}</td>
                  <td data-label={t('Gross total')} className="num">{money(profit.grossRent)}</td>
                  <td data-label={t('Climate fee (pass-through)')} className="num">{money(profit.climateFeePassThrough)}</td>
                  <td data-label={t('Other pass-throughs')} className="num">{money(profit.otherPassThroughs)}</td>
                  <td data-label={t('Booking costs')} className="num">{money(profit.commission)}</td>
                  <td data-label={t('Property expenses')} className="num">{money(profit.ownerExpenses)}</td>
                  <td data-label={t('Net before tax')} className="num">{money(profit.netBeforeOwnerTax)}</td>
                </tr>
              )}
              {(!profit.rows||profit.rows.length===0) && <tr><td colSpan="9" className="report-empty-row">{t('No data for this period.')}</td></tr>}
            </tbody></table>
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
        );
      })()}

      {!isProfit && str && (() => {
        const rows = str.rows || [];
        const warningRows = rows.filter((r) => (r.warnings || '').trim());
        const missingAma = rows.filter((r) => (r.warnings || '').includes('MISSING_AMA')).length;
        const missingId = rows.filter((r) => (r.warnings || '').includes('MISSING_GUEST_ID')).length;
        const missingRent = rows.filter((r) => (r.warnings || '').includes('MISSING_RENT')).length;
        const visible = warningsOnly ? warningRows : rows;
        const warningLabel = (code) => ({ MISSING_AMA: t('Missing AMA'), MISSING_GUEST_ID: t('Missing guest ID'), MISSING_RENT: t('Missing rent') }[code] || code);
        return (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('AADE STR declarations (departure month)')}</h3><p>{t('Due by {date}. Total rent: {total}', { date: str.dueDate, total: money(str.totalGrossRent) })}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}>
            <button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/str-declarations/pdf?month=${encodeURIComponent(month)}`, `str-declarations-${month}.pdf`)}>{t('Export PDF')}</button>
            <label style={{display:'inline-flex', alignItems:'center', gap:'6px'}}>
              <input type="checkbox" checked={warningsOnly} onChange={(e) => setWarningsOnly(e.target.checked)} />
              <span>{t('Show only warnings')}</span>
            </label>
          </div>

          <div className="report-summary-grid" style={{marginTop:'0.75rem'}}>
            <SummaryCard label={t('Declarations')} value={rows.length} detail={t('Departures in selected month')} />
            <SummaryCard label={t('Needs attention')} value={warningRows.length} detail={warningRows.length === 0 ? t('Ready to review') : t('Rows with missing data')} />
            <SummaryCard label={t('Missing AMA')} value={missingAma} detail={t('Property AMA number')} />
            <SummaryCard label={t('Missing guest ID')} value={missingId} detail={t('Guest ID / passport')} />
          </div>
          {missingRent > 0 && <p className="feedback feedback-error" role="status" style={{marginTop:'0.75rem'}}>{t('Missing rent values: {count}', { count: missingRent })}</p>}

          <div className="report-table-wrap" role="region" aria-label={t('AADE STR declarations table')} tabIndex="0">
            <table className="report-table report-table-stack"><thead><tr><th>{t('Property')}</th><th>{t('AMA')}</th><th>{t('Guest')}</th><th>{t('ID/Passport')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th className="num">{t('Nights')}</th><th className="num">{t('Gross total')}</th><th>{t('Status')}</th><th>{t('Warnings')}</th></tr></thead>
            <tbody>
              {visible.map((r)=>(
                <tr key={r.bookingId}>
                  <td data-label={t('Property')}>{r.propertyName}</td>
                  <td data-label={t('AMA')}>{r.amaNumber||'—'}</td>
                  <td data-label={t('Guest')}>{r.guestName}</td>
                  <td data-label={t('ID/Passport')}>{r.guestId||'—'}</td>
                  <td data-label={t('Arrival')}>{r.checkIn}</td>
                  <td data-label={t('Departure')}>{r.checkOut}</td>
                  <td data-label={t('Nights')} className="num">{r.nights}</td>
                  <td data-label={t('Gross total')} className="num">{money(r.grossRent)}</td>
                  <td data-label={t('Status')}>{r.status ? <span className={`status-badge ${r.status === 'confirmed' || r.status === 'completed' ? 'status-badge-success' : r.status === 'cancelled' ? 'status-badge-muted' : 'status-badge-warn'}`}>{r.status}</span> : '—'}</td>
                  <td data-label={t('Warnings')}>{(r.warnings || '').split(',').filter(Boolean).map((w) => <span key={w} className="status-badge status-badge-warn">{warningLabel(w)}</span>)}{!(r.warnings||'').trim() && <span className="status-badge status-badge-success">{t('OK')}</span>}</td>
                </tr>
              ))}
              {visible.length > 0 && (
                <tr style={{fontWeight:700, borderTop:'2px solid #cbd5e1'}}>
                  <td colSpan="6" data-label={t('Total')}>{t('Total')}</td>
                  <td data-label={t('Nights')} className="num">{rows.reduce((s,r)=>s+Number(r.nights||0),0)}</td>
                  <td data-label={t('Gross total')} className="num">{money(str.totalGrossRent)}</td>
                  <td colSpan="2" data-label={t('Warnings')}>{warningRows.length === 0 ? t('No warnings') : t('{count} warning rows', { count: warningRows.length })}</td>
                </tr>
              )}
              {visible.length === 0 && <tr><td colSpan="10" className="report-empty-row">{warningsOnly ? t('No warnings for this month.') : t('No departures in this month.')}</td></tr>}
            </tbody></table>
          </div>
        </details>
        );
      })()}

      {!isProfit && climate && (() => {
        const rows = climate.rows || [];
        const typeLabel = (v) => ({ APARTMENT_ROOM: t('Apartment / room'), DETACHED_LT_80: t('Detached house <= 80 sqm'), DETACHED_GT_80: t('Detached house > 80 sqm') }[v] || v || '—');
        return (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Climate resilience fee (monthly)')}</h3><p>{t('Due by {date}. Nights: {nights}. Total: {total}', { date: climate.dueDate, nights: climate.nightsInMonth, total: money(climate.totalFee) })}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`/api/v1/financial-reports/climate-fee/pdf?month=${encodeURIComponent(month)}`, `climate-fee-${month}.pdf`)}>{t('Export PDF')}</button></div>
          <div className="panel" style={{marginTop:'0.75rem', padding:'12px 14px', background:'var(--app-surface-2, #f7f9fc)'}}>
            <p style={{margin:0}}>{t('Calculated by room climate-fee type and season, per night (season-crossing stays are handled).')}</p>
          </div>
          <div className="report-summary-grid" style={{marginTop:'0.75rem'}}>
            <SummaryCard label={t('Nights in month')} value={climate.nightsInMonth} detail={t('Nights counted for this month')} />
            <SummaryCard label={t('Total climate fee')} value={money(climate.totalFee)} detail={t('To remit (pass-through)')} />
            <SummaryCard label={t('Bookings')} value={rows.length} detail={t('Rows in this report')} />
          </div>
          <div className="report-table-wrap" role="region" aria-label={t('Climate fee table')} tabIndex="0">
            <table className="report-table report-table-stack"><thead><tr><th>{t('Property')}</th><th>{t('Type')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th className="num">{t('Nights in month')}</th><th className="num">{t('Nightly rate')}</th><th className="num">{t('Fee amount')}</th></tr></thead>
            <tbody>
              {rows.map((r,i)=>(<tr key={r.bookingId+'-'+i}><td data-label={t('Property')}>{r.propertyName}</td><td data-label={t('Type')}>{typeLabel(r.climateFeeType)}</td><td data-label={t('Arrival')}>{r.checkIn}</td><td data-label={t('Departure')}>{r.checkOut}</td><td data-label={t('Nights in month')} className="num">{r.nightsInMonth}</td><td data-label={t('Nightly rate')} className="num">{money(r.nightlyRate)}</td><td data-label={t('Fee amount')} className="num">{money(r.feeAmount)}</td></tr>))}
              {rows.length > 0 && (
                <tr style={{fontWeight:700, borderTop:'2px solid #cbd5e1'}}>
                  <td colSpan="4" data-label={t('Total')}>{t('Total')}</td>
                  <td data-label={t('Nights in month')} className="num">{climate.nightsInMonth}</td>
                  <td data-label={t('Nightly rate')} className="num">—</td>
                  <td data-label={t('Fee amount')} className="num">{money(climate.totalFee)}</td>
                </tr>
              )}
              {rows.length === 0 && <tr><td colSpan="7" className="report-empty-row">{t('No climate-fee nights in this month.')}</td></tr>}
            </tbody></table>
          </div>
        </details>
        );
      })()}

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
    const existing = groups.get(id) || { id, name: label, bookings: 0, guests: 0, nights: 0, grossTotal: 0, receivedTotal: 0, costsTotal: 0, passThroughTotal: 0, balance: 0 };
    existing.bookings += 1;
    existing.guests += Number(b.numOfGuests) || 0;
    existing.nights += Number(b.numOfNights) || 0;
    existing.grossTotal += Number(b.grossTotal) || 0;
    existing.receivedTotal += Number(b.receivedTotal) || 0;
    existing.costsTotal += Number(b.costsTotal) || 0;
    existing.passThroughTotal += Number(b.passThroughTotal) || 0;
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
    nights: acc.nights + (Number(row.nights) || 0),
    grossTotal: acc.grossTotal + (Number(row.grossTotal) || 0),
    receivedTotal: acc.receivedTotal + (Number(row.receivedTotal) || 0),
    balance: acc.balance + (Number(row.balance) || 0),
  }), { bookings: 0, nights: 0, grossTotal: 0, receivedTotal: 0, balance: 0 });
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
                <th>{t('Nights')}</th>
                <th>{t('Gross total')}</th>
                <th>{t('Received')}</th>
                <th>{t('Balance')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.name}</th>
                  <td>{row.bookings}</td>
                  <td>{row.nights}</td>
                  <td>{money(row.grossTotal)}</td>
                  <td>{money(row.receivedTotal)}</td>
                  <td>{money(row.balance)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan="6" className="report-empty-row">{t('No bookings start in this period.')}</td></tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row">{t('Total')}</th>
                  <td>{totals.bookings}</td>
                  <td>{totals.nights}</td>
                  <td>{money(totals.grossTotal)}</td>
                  <td>{money(totals.receivedTotal)}</td>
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
