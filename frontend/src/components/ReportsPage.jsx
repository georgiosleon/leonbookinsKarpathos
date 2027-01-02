import { useEffect, useMemo, useState } from 'react';
import { getBookingMode } from '../bookingConfig.js';
import { useOptions } from '../optionsContext.jsx';
import {
  fetchBookings,
  bookingPdfUrl,
  isAuthRedirectError,
  logout,
  fetchProfitReport,
  fetchStatutoryReport,
  downloadReportPdf,
  fetchEnabledReportDefinitions,
} from '../bookingApi.js';
import { selectBookingsForReport, summarizeBookings, buildCashForecast, CASH_FORECAST_HORIZONS } from '../reportLogic.js';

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

function Money({ value, direction = 'neutral', title }) {
  const { locale } = useLanguage();
  const cfg = direction === 'in'
    ? { arrow: '↑', color: '#15803d', label: 'Inflow' }
    : direction === 'out'
    ? { arrow: '↓', color: '#dc2626', label: 'Outflow' }
    : { arrow: '•', color: '#64748b', label: 'Neutral' };
  return (
    <span style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }} title={title || cfg.label}>
      <span aria-label={cfg.label} style={{ color: cfg.color, fontWeight: 800, fontSize: '0.9em', lineHeight: 1 }}>{cfg.arrow}</span>
      <span>{formatMoney(value, locale)}</span>
    </span>
  );
}

function DirectionLegend({ t }) {
  const item = (arrow, color, label) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginRight: '0.75rem' }}>
      <span style={{ color, fontWeight: 800 }}>{arrow}</span><span>{label}</span>
    </span>
  );
  return (
    <p className="muted small" style={{ marginTop: '0.5rem' }}>
      {item('↑', '#15803d', t('Inflow'))}
      {item('↓', '#dc2626', t('Outflow'))}
      {item('•', '#64748b', t('Neutral / pass-through'))}
    </p>
  );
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

export function ReportsPage({ allowedResourceTypes } = {}) {
  const { config, options, visibleResourceTypes, hasAssets, optionsLoaded } = useOptions();
  const types = (allowedResourceTypes && allowedResourceTypes.length ? allowedResourceTypes : (visibleResourceTypes || []));
  const noAssets = optionsLoaded && !hasAssets;
  const baseMode = useMemo(() => {
    const requestedMode = new URLSearchParams(window.location.search).get('type');
    return getBookingMode(requestedMode, types, config);
  }, [types, config]);
  const [reportAssetType, setReportAssetType] = useState(() => baseMode.id || 'ALL');
  const [reportAssetId, setReportAssetId] = useState('');
  const typeOptions = useMemo(() => (options.assetTypes || []).filter((t) => (options.assets || []).some((a) => a.type === t.id)), [options.assetTypes, options.assets]);
  const assetOptions = useMemo(() => {
    const all = (options.assets || []).filter((a) => reportAssetType === 'ALL' || a.type === reportAssetType);
    return all;
  }, [options.assets, reportAssetType]);
  useEffect(() => { setReportAssetId(''); }, [reportAssetType]);
  const [bookings, setBookings] = useState([]);
  const [range, setRange] = useState(() => {
    const d = currentMonthRange();
    return { startDate: stored('reports.range.start', d.startDate), endDate: stored('reports.range.end', d.endDate) };
  });
  const [agencyFilter, setAgencyFilter] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [reportSection, setReportSection] = useState(() => stored('reports.section', 'bookings'));
  const [reportDefs, setReportDefs] = useState([]);
  const [selectedReportDefId, setSelectedReportDefId] = useState(() => stored('reports.defId', ''));
  useEffect(() => { store('reports.section', reportSection); }, [reportSection]);
  useEffect(() => { store('reports.defId', selectedReportDefId); }, [selectedReportDefId]);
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
    fetchBookings()
      .then((data) => {
        if (active) setBookings(data);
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

  useEffect(() => {
    if (userLoading || !canAccessReports) return undefined;
    let active = true;
    fetchEnabledReportDefinitions()
      .then((defs) => {
        if (!active) return;
        const list = Array.isArray(defs) ? defs : [];
        setReportDefs(list);
        if (list.length > 0) {
          const found = list.find((d) => d.id === selectedReportDefId) || list[0];
          setSelectedReportDefId(found.id);
          applyReportDef(found);
        }
      })
      .catch((e) => { if (active && !isAuthRedirectError(e)) showError(e.message); });
    return () => { active = false; };
  }, [userLoading, canAccessReports]);

  function parseDefConfig(def) { try { return def?.configJson ? JSON.parse(def.configJson) : {}; } catch { return {}; } }
  function applyReportDef(def) {
    if (!def) return;
    const kind = def.kind;
    if (kind === 'PROFIT') setReportSection('profit');
    else if (kind === 'EXPENSES_BY_CATEGORY') setReportSection('profit'); // shown inside profit view
    else if (kind === 'BOOKINGS') setReportSection('bookings');
    else if (kind === 'STATUTORY_PLUGIN') setReportSection('compliance');
    else if (kind === 'CASH_FORECAST') setReportSection('cash');
    setReportAssetType(def.assetType || 'ALL');
    setReportAssetId('');
  }
  const selectedReportDef = useMemo(() => reportDefs.find((d) => d.id === selectedReportDefId) || null, [reportDefs, selectedReportDefId]);
  const selectedReportConfig = useMemo(() => parseDefConfig(selectedReportDef), [selectedReportDef]);
  const showFilter = (name, def = true) => (selectedReportConfig?.filters?.[name] ?? def);


  const mode = useMemo(() => {
    if (reportAssetType === 'ALL') {
      const resources = (options.assets || [])
        .filter((a) => !reportAssetId || a.id === reportAssetId)
        .map((a) => ({ id: a.id, text: a.name, type: a.type, housekeepingStatus: a.housekeepingStatus }));
      return { ...baseMode, id: 'ALL', resourceLabel: 'Asset', resources, housekeeping: false, statutoryLinks: [] };
    }
    const m = getBookingMode(reportAssetType, types, config);
    const resources = (reportAssetId ? m.resources.filter((r) => r.id === reportAssetId) : m.resources);
    return { ...m, resources };
  }, [reportAssetType, reportAssetId, options.assets, baseMode, types, config]);
  const customerTypes = (config.bookingModes[reportAssetType] || baseMode).customerTypes || baseMode.customerTypes || [];
  const agencies = (config.bookingModes[reportAssetType] || baseMode).agencies || baseMode.agencies || [];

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
  const pdfUrl = (reportQueryIsValid && reportAssetType !== 'ALL')
    ? bookingPdfUrl(range.startDate, range.endDate, language, reportAssetType, { agency: agencyFilter, customerTypeId: customerTypeFilter, name: nameFilter, paymentStatus: paymentStatusFilter })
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
          allowedResourceTypes={types}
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
        allowedResourceTypes={types}
      />

      <PageHelp pageId="reports" />
      {noAssets && (
        <section className="panel"><div className="panel-heading"><div><h2>{t('No assets yet')}</h2><p>{isAdmin ? t('Create your first asset to start booking.') : t('No assets configured yet. Ask an admin to add one.')}</p></div>{isAdmin && <a className="button button-primary" href="/?page=booking-options">{t('Add asset')}</a>}</div></section>
      )}
      <div className="print-only" style={{ marginBottom: '12px' }}>
        <strong>{t('Reports')}</strong> — {t(reportSection === 'profit' ? 'Profit reports' : reportSection === 'compliance' ? 'Compliance reports' : reportSection === 'cash' ? 'Cash forecast' : 'Bookings report')} — {range.startDate} → {range.endDate}
      </div>

      <div className="toolbar" aria-label={t('Reports sections')} style={{ marginBottom: '1rem', display:'flex', gap:'8px', flexWrap:'wrap', alignItems:'end' }}>
        {reportDefs.length > 0 ? (
          <label className="field" style={{minWidth:280}}>
            <span>{t('Report template')}</span>
            <select value={selectedReportDefId} onChange={(e)=>{ const id=e.target.value; setSelectedReportDefId(id); const def=reportDefs.find(d=>d.id===id); if(def) applyReportDef(def); }}>
              {reportDefs.map((d)=>(<option key={d.id} value={d.id}>{d.name}</option>))}
            </select>
          </label>
        ) : null}
        {[{id:'bookings', label:t('Bookings report')}, {id:'cash', label:t('Cash forecast')}, {id:'profit', label:t('Profit reports')}, {id:'compliance', label:t('Compliance reports')}].map((item) => (
          <button key={item.id} type="button" className={`button ${reportSection===item.id ? 'button-primary' : 'button-muted'}`} onClick={()=>{
            setReportSection(item.id);
            const match = reportDefs.find((d) => (item.id === 'bookings' && d.kind === 'BOOKINGS') || (item.id === 'cash' && d.kind === 'CASH_FORECAST') || (item.id === 'profit' && (d.kind === 'PROFIT' || d.kind === 'EXPENSES_BY_CATEGORY')) || (item.id === 'compliance' && d.kind === 'STATUTORY_PLUGIN'));
            if (match) setSelectedReportDefId(match.id);
            else setSelectedReportDefId('');
          }} aria-pressed={reportSection===item.id}>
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
            {!pdfUrl && reportQueryIsValid && reportAssetType === 'ALL' && (
              <span className="field-note">{t('Select a specific asset type to export PDF.')}</span>
            )}
          </div>
        </div>

        {reportRangeInvalid && <p className="feedback feedback-error" role="alert">{t('From date must be before or equal to To date.')}</p>}
        <div className="report-filters">
          {showFilter('assetType') && <label className="field">
            <span>{t('Asset type')}</span>
            <select value={reportAssetType} onChange={(e) => setReportAssetType(e.target.value)}>
              <option value="ALL">{t('All types')}</option>
              {typeOptions.map((type) => <option key={type.id} value={type.id}>{type.emoji ? `${type.emoji} ` : ''}{t(type.label)}</option>)}
            </select>
          </label>}
          {showFilter('asset') && <label className="field">
            <span>{t('Asset')}</span>
            <select value={reportAssetId} onChange={(e) => setReportAssetId(e.target.value)}>
              <option value="">{t('All assets')}</option>
              {assetOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>}
          {showFilter('dateRange') && <label className="field">
            <span>{t('From')}</span>
            <input
              type="date"
              value={range.startDate}
              onChange={(event) => updateRange('startDate', event.target.value)}
            />
          </label>}
          {showFilter('dateRange') && <label className="field">
            <span>{t('To')}</span>
            <input
              type="date"
              value={range.endDate}
              min={range.startDate || undefined}
              onChange={(event) => updateRange('endDate', event.target.value)}
            />
          </label>}
          {showFilter('agency') && <label className="field">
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
          </label>}
          {showFilter('customerType') && <label className="field">
            <span>{t('Customer type')}</span>
            <select value={customerTypeFilter} onChange={(event) => setCustomerTypeFilter(event.target.value)}>
              <option value="">{t('All')}</option>
              <option value="__none__">{t('Unspecified')}</option>
              {customerTypes.map((ct) => <option key={ct.id} value={ct.id}>{ct.emoji ? `${ct.emoji} ${ct.name}` : ct.name}</option>)}
            </select>
          </label>}
          {showFilter('paymentStatus') && <label className="field">
            <span>{t('Payment status')}</span>
            <select value={paymentStatusFilter} onChange={(event) => setPaymentStatusFilter(event.target.value)}>
              <option value="">{t('All')}</option>
              <option value="unpaid">{t('Unpaid')}</option>
              <option value="partial">{t('Partially paid')}</option>
              <option value="paid">{t('Paid in full')}</option>
            </select>
          </label>}
          {showFilter('name') && <label className="field">
            <span>{t('Name / phone / email')}</span>
            <input
              type="search"
              value={nameFilter}
              onChange={(event) => setNameFilter(event.target.value)}
              placeholder={t('Search name, phone or email…')}
            />
          </label>}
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
            <SummaryCard label={t('Gross total')} value={<Money value={summary.grossTotal} direction="in" />} detail={t('Active/paid bookings')} />
            <SummaryCard label={t('Received')} value={<Money value={summary.receivedTotal} direction="in" />} detail={t('Payments received')} />
            <SummaryCard label={t('Outstanding balance')} value={<Money value={summary.balance} direction={Number(summary.balance) > 0 ? 'in' : 'neutral'} />} detail={t('Gross total - received')} />
          </section>
          <DirectionLegend t={t} />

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
                      <td>{booking.assetName ?? booking.assetId}</td>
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

      {reportSection === 'cash' && <CashForecastPanel bookings={bookings} t={t} locale={locale} assetType={reportAssetType === 'ALL' ? '' : reportAssetType} />}

      {reportSection === 'profit' && <FinancialReportsPanel locale={locale} t={t} mode="profit" reportAssetType={reportAssetType} reportAssetId={reportAssetId} typeOptions={typeOptions} assetOptions={assetOptions} onTypeChange={setReportAssetType} onAssetChange={setReportAssetId} reportConfig={selectedReportConfig} />}
      {reportSection === 'compliance' && <FinancialReportsPanel locale={locale} t={t} mode={{ reportMode: 'compliance', statutoryLinks: (reportAssetType !== 'ALL' ? (config.bookingModes[reportAssetType]?.statutoryLinks || []) : []) }} reportAssetType={reportAssetType} reportAssetId={reportAssetId} typeOptions={typeOptions} assetOptions={assetOptions} onTypeChange={setReportAssetType} onAssetChange={setReportAssetId} reportConfig={selectedReportConfig} />}

      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
    </main>
  );
}




function FinancialReportsPanel({ locale, t, mode = 'profit', reportAssetType = 'ALL', reportAssetId = '', typeOptions = [], assetOptions = [], onTypeChange, onAssetChange, reportConfig = {} }) {
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const [month, setMonth] = useState(stored('reports.month', `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`));
  const [from, setFrom] = useState(stored('reports.profit.from', `${today.getFullYear()}-01-01`));
  const [to, setTo] = useState(stored('reports.profit.to', `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(new Date(today.getFullYear(), today.getMonth()+1, 0).getDate()).padStart(2,'0')}`));

  useEffect(() => { store('reports.month', month); }, [month]);
  useEffect(() => { store('reports.profit.from', from); store('reports.profit.to', to); }, [from, to]);
  const [profit, setProfit] = useState(null);
  const [statutory, setStatutory] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [warningsOnly, setWarningsOnly] = useState(false);
  const panelMode = typeof mode === 'string' ? mode : (mode?.reportMode || 'profit');
  const isProfitPanel = panelMode === 'profit';
  const links = (typeof mode === 'object' && mode?.statutoryLinks) ? mode.statutoryLinks : [];
  const assetTypeParam = reportAssetType === 'ALL' ? '' : reportAssetType;
  const assetIdParam = reportAssetId || '';

  async function load() {
    if (isProfitPanel ? !from || !to : !month) {
      setErr(isProfitPanel ? t('Select a period.') : t('Select a month.'));
      setProfit(null); setStatutory({});
      return;
    }
    setBusy(true); setErr('');
    const groupBy = reportConfig?.groupBy || 'asset';
    const jobs = isProfitPanel
      ? [['profit', fetchProfitReport({ from, to, assetId: assetIdParam, assetType: assetTypeParam, groupBy })]]
      : links.map((link) => [link.id, fetchStatutoryReport(link, month, assetIdParam)]);
    const results = await Promise.allSettled(jobs.map(([, promise]) => promise));
    const messages = [];
    const nextStat = {};
    results.forEach((result, i) => {
      const key = jobs[i][0];
      if (key === 'profit') {
        if (result.status === 'fulfilled') setProfit(result.value);
        else { setProfit(null); messages.push(result.reason?.message || String(result.reason)); }
      } else {
        if (result.status === 'fulfilled') nextStat[key] = result.value;
        else messages.push(result.reason?.message || String(result.reason));
      }
    });
    if (!isProfitPanel) setStatutory(nextStat);
    if (messages.length) setErr(messages.join(' '));
    setBusy(false);
  }

  async function exportPdf(url, filename) {
    setErr('');
    try { await downloadReportPdf(url, filename); }
    catch (e) { setErr(e.message); }
  }

  useEffect(() => { load(); }, [from, to, month, panelMode, assetTypeParam, assetIdParam, reportConfig?.groupBy, JSON.stringify(links.map(l=>l.id))]); // eslint-disable-line

  const money = (v) => formatMoney(Number(v)||0, locale);
  return (
    <section className="panel" aria-label={isProfitPanel ? t('Profit reports') : t('Compliance reports')}>
      <div className="panel-heading"><div><h2>{isProfitPanel ? t('Profit reports') : t('Compliance reports')}</h2><p>{isProfitPanel ? t('Profit summary and profit estimate (estimates for accountant handoff).') : t('AADE STR declarations and climate resilience fee (estimates for accountant handoff).')}</p></div>
        <div className="report-actions"><button type="button" className="button button-muted" onClick={load} disabled={busy}>{t('Refresh')}</button></div>
      </div>
      {busy && <p className="feedback" role="status">{t('Loading...')}</p>}
      {err && <p className="feedback feedback-error" role="alert">{err}</p>}
      <div className="report-filters">
        <label className="field">
          <span>{t('Asset type')}</span>
          <select value={reportAssetType} onChange={(e) => onTypeChange?.(e.target.value)}>
            <option value="ALL">{t('All types')}</option>
            {typeOptions.map((type) => <option key={type.id} value={type.id}>{type.emoji ? `${type.emoji} ` : ''}{t(type.label)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('Asset')}</span>
          <select value={reportAssetId} onChange={(e) => onAssetChange?.(e.target.value)}>
            <option value="">{t('All assets')}</option>
            {assetOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        {isProfitPanel && (<>
          <label className="field"><span>{t('Profit from')}</span><input type="date" value={from} onChange={(e)=>{ const v=e.target.value; setFrom(v); if (to && v && v>to) setTo(v); }} /></label>
          <label className="field"><span>{t('Profit to')}</span><input type="date" min={from||undefined} value={to} onChange={(e)=>{ const v=e.target.value; setTo(v); if (from && v && v<from) setFrom(v); }} /></label>
        </>)}
        {!isProfitPanel && (
          <label className="field">
            <span>{t('Month (AADE / climate fee)')}</span>
            <div className="month-picker">
              <select aria-label={t('Month')} value={month ? month.slice(5, 7) : '01'} onChange={(e) => setMonth(`${(month||'2026-01').slice(0, 4)}-${e.target.value}`)}>
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                  <option key={m} value={m}>{new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, Number(m) - 1, 1))}</option>
                ))}
              </select>
              <input aria-label={t('Year')} type="number" min="2000" max="2100" step="1" value={month ? month.slice(0, 4) : ''} onChange={(e) => { const raw = e.target.value; if (raw === '') { setMonth(''); return; } const y = Number(raw); if (Number.isInteger(y) && y >= 2000 && y <= 2100) setMonth(`${String(y)}-${(month && month.slice(5, 7)) || '01'}`); }} />
            </div>
          </label>
        )}
      </div>

      {isProfitPanel && profit && (() => {
        const checks = profit.checks || {};
        const climateMismatch = Math.abs(Number(checks.climateFeeDifference) || 0) > 0.005;
        const hasDuplicates = Number(checks.duplicateLinkedExpenses) > 0;
        return (
        <details open style={{marginTop:'1rem'}}>
          <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Profit summary')}</h3><p>{t('Understand how gross total becomes net before tax.')}</p></div></summary>
          <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => {
            const q = new URLSearchParams({ from, to });
            if (assetIdParam) q.set('assetId', assetIdParam);
            if (assetTypeParam) q.set('assetType', assetTypeParam);
            if (reportConfig?.groupBy) q.set('groupBy', reportConfig.groupBy);
            const suffix = assetIdParam ? `-${assetIdParam}` : (assetTypeParam ? `-${assetTypeParam}` : '');
            exportPdf(`/api/v1/financial-reports/profit/pdf?${q.toString()}`, `profit-${from}-${to}${suffix}.pdf`);
          }}>{t('Export PDF')}</button></div>
          <div className="report-summary-grid" style={{marginTop:'0.75rem'}}>
            <SummaryCard label={t('Gross total')} value={<Money value={profit.grossRent} direction="in" />} detail={t('Total charged (incl. pass-throughs)')} />
            <SummaryCard label={t('Booking costs')} value={<Money value={profit.commission} direction="out" />} detail={t('Per-booking costs (commission, cleaning, etc.)')} />
            <SummaryCard label={t('Climate fee (pass-through)')} value={<Money value={profit.climateFeePassThrough} direction="neutral" />} detail={t('Statutory climate fee collected')} />
            <SummaryCard label={t('Other pass-throughs')} value={<Money value={profit.otherPassThroughs} direction="neutral" />} detail={t('Other collected & remitted lines')} />
            <SummaryCard label={t('Property expenses')} value={<Money value={profit.ownerExpenses} direction="out" />} detail={t('From Expenses page')} />
            <SummaryCard label={t('Net before tax')} value={<Money value={profit.netBeforeOwnerTax} direction={Number(profit.netBeforeOwnerTax) >= 0 ? 'in' : 'out'} />} detail={t('Gross - pass-throughs - booking costs - property expenses')} />
          </div>
          <DirectionLegend t={t} />
          {checks && (
            <div className="fin-checks" aria-label={t('Financial checks')}>
              <div className="fin-checks-head"><h4>{t('Financial checks')}</h4></div>
              <div className="fin-checks-grid">
                <div className="fin-check-item"><span>{t('Climate fee expected (rules)')}</span><strong>{money(checks.climateFeeExpected)}</strong></div>
                <div className="fin-check-item"><span>{t('Climate fee collected (booking lines)')}</span><strong>{money(checks.climateFeeCollected)}</strong></div>
                <div className="fin-check-item"><span>{t('Climate fee difference')}</span><strong>{money(checks.climateFeeDifference)}</strong></div>
                <div className="fin-check-item"><span>{t('Potential duplicate linked expenses')}</span><strong>{checks.duplicateLinkedExpenses} ({money(checks.duplicateLinkedExpensesAmount)})</strong></div>
              </div>
              {(climateMismatch || hasDuplicates) && <p className="feedback feedback-warn" role="status" style={{margin:'8px 0 0'}}>{t('Financial checks found items to review: {climate} climate fee difference, {count} possible duplicate linked expense(s).', { climate: money(checks.climateFeeDifference), count: checks.duplicateLinkedExpenses })}</p>}
            </div>
          )}
          {(reportConfig?.chart && reportConfig.chart !== 'none' && (profit.rows||[]).length > 0) && (() => {
            const rows = (profit.rows||[]).slice(0, 12);
            const vals = rows.map(r => Number(r.netBeforeOwnerTax || 0));
            const max = Math.max(1, ...vals.map(v => Math.abs(v)));
            return (
              <div style={{marginTop:'1rem', padding:'12px', border:'1px solid #ddd', borderRadius:'8px', background:'#fff'}}>
                <div style={{fontWeight:600, marginBottom:'8px'}}>{t('Chart')} ({reportConfig.chart}) — {t('Net before tax')}</div>
                <div style={{display:'flex', alignItems:'end', gap:'8px', minHeight:'140px'}}>
                  {rows.map((r)=>{ const v = Number(r.netBeforeOwnerTax||0); const h = Math.round((Math.abs(v)/max)*120); return (
                    <div key={r.assetId} style={{flex:1, minWidth:24, textAlign:'center'}}>
                      <div style={{fontSize:'0.72em', marginBottom:'4px'}}>{money(r.netBeforeOwnerTax)}</div>
                      <div style={{height:`${Math.max(4,h)}px`, background: v>=0 ? '#7fb3e6' : '#e6a3a3', borderRadius:'4px 4px 0 0'}} title={r.assetName}></div>
                      <div style={{fontSize:'0.72em', marginTop:'4px', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.assetName}</div>
                    </div>
                  );})}
                </div>
              </div>
            );
          })()}
          <div className="report-table-wrap" role="region" aria-label={t('Profit by property')} tabIndex="0" style={{marginTop:'1rem'}}>
            <table className="report-table report-table-stack"><thead><tr><th>{reportConfig?.groupBy === 'month' ? t('Month') : t('Property')}</th><th>{t('Type')}</th><th className="num">{t('Bookings')}</th><th className="num">{t('Nights')}</th><th className="num">{t('Gross total')}</th><th className="num">{t('Booking costs')}</th><th className="num">{t('Property expenses')}</th><th className="num">{t('Net before tax')}</th></tr></thead>
            <tbody>
              {(profit.rows||[]).map((r)=>(<tr key={r.assetId}><th scope="row" data-label={t('Property')}>{r.assetName}</th><td data-label={t('Type')}>{r.assetType || '—'}</td><td data-label={t('Bookings')} className="num">{r.bookings}</td><td data-label={t('Nights')} className="num">{r.nights}</td><td data-label={t('Gross total')} className="num"><Money value={r.grossRent} direction="in" /></td><td data-label={t('Booking costs')} className="num"><Money value={r.commission} direction="out" /></td><td data-label={t('Property expenses')} className="num"><Money value={r.ownerExpenses} direction="out" /></td><td data-label={t('Net before tax')} className="num"><Money value={r.netBeforeOwnerTax} direction={Number(r.netBeforeOwnerTax) >= 0 ? 'in' : 'out'} /></td></tr>))}
              {(!profit.rows||profit.rows.length===0) && <tr><td colSpan="8" className="report-empty-row">{t('No data for this period.')}</td></tr>}
            </tbody></table>
          </div>
        </details>
        );
      })()}

      {!isProfitPanel && links.length === 0 && <p className="feedback" role="status">{t('No statutory reports are configured for this asset type.')}</p>}

      {!isProfitPanel && links.map((link) => {
        const report = statutory[link.id];
        if (!report) return null;
        if (link.id === 'str-declarations') {
          const rows = report.rows || [];
          const warningRows = rows.filter((r) => (r.warnings || '').trim());
          const visible = warningsOnly ? warningRows : rows;
          const warningLabel = (code) => ({ MISSING_AMA: t('Missing AMA'), MISSING_GUEST_ID: t('Missing guest ID'), MISSING_RENT: t('Missing rent') }[code] || code);
          return (
            <details open key={link.id} style={{marginTop:'1rem'}}>
              <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('AADE STR declarations (departure month)')}</h3><p>{t('Due by {date}. Total rent: {total}', { date: report.dueDate, total: money(report.totalGrossRent) })}</p></div></summary>
              <div className="action-row" style={{marginTop:'0.5rem'}}>
                <button type="button" className="button button-muted" onClick={() => { const q = new URLSearchParams({ month }); if (assetIdParam) q.set('assetId', assetIdParam); exportPdf(`${link.pdfPath}?${q}`, `str-declarations-${month}.pdf`); }}>{t('Export PDF')}</button>
                <label style={{display:'inline-flex', alignItems:'center', gap:'6px'}}><input type="checkbox" checked={warningsOnly} onChange={(e) => setWarningsOnly(e.target.checked)} /><span>{t('Show only warnings')}</span></label>
              </div>
              <div className="report-table-wrap" role="region" aria-label={t('AADE STR declarations table')} tabIndex="0">
                <table className="report-table report-table-stack"><thead><tr><th>{t('Property')}</th><th>{t('AMA')}</th><th>{t('Guest')}</th><th>{t('ID/Passport')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th className="num">{t('Nights')}</th><th className="num">{t('Gross total')}</th><th>{t('Status')}</th><th>{t('Warnings')}</th></tr></thead>
                <tbody>
                  {visible.map((r)=>(<tr key={r.bookingId}><td data-label={t('Property')}>{r.assetName}</td><td data-label={t('AMA')}>{r.amaNumber||'—'}</td><td data-label={t('Guest')}>{r.guestName}</td><td data-label={t('ID/Passport')}>{r.guestId||'—'}</td><td data-label={t('Arrival')}>{r.checkIn}</td><td data-label={t('Departure')}>{r.checkOut}</td><td data-label={t('Nights')} className="num">{r.nights}</td><td data-label={t('Gross total')} className="num">{money(r.grossRent)}</td><td data-label={t('Status')}>{r.status||'—'}</td><td data-label={t('Warnings')}>{(r.warnings || '').split(',').filter(Boolean).map((w) => <span key={w} className="status-badge status-badge-warn">{warningLabel(w)}</span>)}{!(r.warnings||'').trim() && <span className="status-badge status-badge-success">{t('OK')}</span>}</td></tr>))}
                  {visible.length === 0 && <tr><td colSpan="10" className="report-empty-row">{warningsOnly ? t('No warnings for this month.') : t('No departures in this month.')}</td></tr>}
                </tbody></table>
              </div>
            </details>
          );
        }
        if (link.id === 'climate-fee') {
          const rows = report.rows || [];
          const typeLabel = (v) => ({ APARTMENT_ROOM: t('Apartment / room'), DETACHED_LT_80: t('Detached house <= 80 sqm'), DETACHED_GT_80: t('Detached house > 80 sqm') }[v] || v || '—');
          return (
            <details open key={link.id} style={{marginTop:'1rem'}}>
              <summary className="panel-heading" style={{cursor:'pointer', listStyle:'revert'}}><div><h3 style={{display:'inline'}}>{t('Climate resilience fee (monthly)')}</h3><p>{t('Due by {date}. Nights: {nights}. Total: {total}', { date: report.dueDate, nights: report.nightsInMonth, total: money(report.totalFee) })}</p></div></summary>
              <div className="action-row" style={{marginTop:'0.5rem'}}><button type="button" className="button button-muted" onClick={() => exportPdf(`${link.pdfPath}?month=${encodeURIComponent(month)}`, `climate-fee-${month}.pdf`)}>{t('Export PDF')}</button></div>
              <div className="report-table-wrap" role="region" aria-label={t('Climate fee table')} tabIndex="0">
                <table className="report-table report-table-stack"><thead><tr><th>{t('Property')}</th><th>{t('Type')}</th><th>{t('Arrival')}</th><th>{t('Departure')}</th><th className="num">{t('Nights in month')}</th><th className="num">{t('Nightly rate')}</th><th className="num">{t('Fee amount')}</th></tr></thead>
                <tbody>
                  {rows.map((r,i)=>(<tr key={r.bookingId+'-'+i}><td data-label={t('Property')}>{r.assetName}</td><td data-label={t('Type')}>{typeLabel(r.climateFeeType)}</td><td data-label={t('Arrival')}>{r.checkIn}</td><td data-label={t('Departure')}>{r.checkOut}</td><td data-label={t('Nights in month')} className="num">{r.nightsInMonth}</td><td data-label={t('Nightly rate')} className="num">{money(r.nightlyRate)}</td><td data-label={t('Fee amount')} className="num">{money(r.feeAmount)}</td></tr>))}
                  {rows.length === 0 && <tr><td colSpan="7" className="report-empty-row">{t('No climate-fee nights in this month.')}</td></tr>}
                </tbody></table>
              </div>
            </details>
          );
        }
        return null;
      })}
    </section>
  );
}


function CashForecastPanel({ bookings, t, locale, assetType = '' }) {
  const [horizon, setHorizon] = useState(stored('reports.cash.horizon', '1m'));
  const [customFrom, setCustomFrom] = useState(stored('reports.cash.from', ''));
  const [customTo, setCustomTo] = useState(stored('reports.cash.to', ''));
  useEffect(() => { store('reports.cash.horizon', horizon); }, [horizon]);
  useEffect(() => { store('reports.cash.from', customFrom); store('reports.cash.to', customTo); }, [customFrom, customTo]);

  const forecast = useMemo(() => buildCashForecast(bookings, {
    today: new Date(),
    horizon,
    from: customFrom,
    to: customTo,
    assetType,
  }), [bookings, horizon, customFrom, customTo, assetType]);

  const horizonLabels = {
    '1w': t('1 week'),
    '2w': t('2 weeks'),
    '3w': t('3 weeks'),
    '1m': t('1 month'),
    '2m': t('2 months'),
    '3m': t('3 months'),
    '6m': t('6 months'),
    'all': t('All upcoming'),
    'custom': t('Custom'),
  };

  const windowLabel = forecast.window.to
    ? `${forecast.window.from} → ${forecast.window.to}`
    : `${forecast.window.from} → ${t('All upcoming')}`;

  return (
    <section className="panel" aria-label={t('Cash forecast')}>
      <div className="panel-heading">
        <div>
          <h2>{t('Cash forecast')}</h2>
          <p className="muted small">{t('Expected money coming in from unpaid booking balances. Uses due date, or arrival date when no due date is set.')}</p>
        </div>
        <div className="report-actions">
          <button type="button" className="button button-primary" onClick={() => {
            const q = new URLSearchParams({ from: forecast.window.from || forecast.todayIso });
            if (forecast.window.to) q.set('to', forecast.window.to);
            if (assetType) q.set('assetType', assetType);
            downloadReportPdf(`/api/v1/financial-reports/cash-forecast/pdf?${q.toString()}`, `cash-forecast-${forecast.window.from || forecast.todayIso}-${forecast.window.to || 'upcoming'}.pdf`);
          }}>{t('Export PDF')}</button>
        </div>
      </div>

      <div className="toolbar" style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'end' }}>
        <label className="field" style={{ minWidth: 180 }}>
          <span>{t('Horizon')}</span>
          <select value={horizon} onChange={(e) => setHorizon(e.target.value)}>
            {CASH_FORECAST_HORIZONS.map((id) => <option key={id} value={id}>{horizonLabels[id] || id}</option>)}
          </select>
        </label>
        {horizon === 'custom' && (
          <>
            <label className="field"><span>{t('From')}</span><input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} /></label>
            <label className="field"><span>{t('To')}</span><input type="date" value={customTo} min={customFrom || undefined} onChange={(e) => setCustomTo(e.target.value)} /></label>
          </>
        )}
        <div className="muted small" style={{ paddingBottom: '0.5rem' }}>{windowLabel}</div>
      </div>

      <div className="report-summary-grid" style={{ marginBottom: '1rem' }}>
        <SummaryCard label={t('Expected inflow')} value={<Money value={forecast.totals.balance} direction="in" />} detail={t('{count} booking(s) in selected window', { count: forecast.totals.count })} />
        <SummaryCard label={t('Overdue balance')} value={<Money value={forecast.overdueTotals.balance} direction={forecast.overdueTotals.balance > 0 ? 'out' : 'neutral'} />} detail={t('{count} overdue booking(s)', { count: forecast.overdueTotals.count })} />
        <SummaryCard label={t('Gross (window)')} value={<Money value={forecast.totals.gross} direction="neutral" />} detail={t('Contract value for bookings in window')} />
        <SummaryCard label={t('Already received (window)')} value={<Money value={forecast.totals.received} direction="in" />} detail={t('Payments already recorded')} />
      </div>
      <DirectionLegend t={t} />

      <div className="table-wrap" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginBottom: '0.5rem' }}>{t('Future inflow at a glance')}</h3>
        <table className="report-table report-table-stack">
          <thead>
            <tr>
              <th>{t('Horizon')}</th>
              <th className="num">{t('Bookings')}</th>
              <th className="num">{t('Expected inflow')}</th>
              <th className="num">{t('Already received')}</th>
              <th className="num">{t('Gross total')}</th>
            </tr>
          </thead>
          <tbody>
            {forecast.horizonTotals.map((row) => (
              <tr key={row.id} style={row.id === horizon ? { background: '#f0fdf4' } : undefined}>
                <td data-label={t('Horizon')}>{horizonLabels[row.id] || row.id}</td>
                <td data-label={t('Bookings')} className="num">{row.count}</td>
                <td data-label={t('Expected inflow')} className="num"><Money value={row.balance} direction="in" /></td>
                <td data-label={t('Already received')} className="num"><Money value={row.received} direction="in" /></td>
                <td data-label={t('Gross total')} className="num"><Money value={row.gross} direction="neutral" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-wrap" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginBottom: '0.5rem' }}>{t('Expected incoming payments')}</h3>
        {forecast.rows.length === 0 ? (
          <p className="muted">{t('No unpaid balances in this window.')}</p>
        ) : (
          <table className="report-table report-table-stack">
            <thead>
              <tr>
                <th>{t('Expected date')}</th>
                <th>{t('Asset')}</th>
                <th>{t('Guest')}</th>
                <th>{t('Status')}</th>
                <th className="num">{t('Gross total')}</th>
                <th className="num">{t('Received')}</th>
                <th className="num">{t('Balance due')}</th>
                <th>{t('Date basis')}</th>
              </tr>
            </thead>
            <tbody>
              {forecast.rows.map((row) => (
                <tr key={row.id}>
                  <td data-label={t('Expected date')}>{row.expectedDate}</td>
                  <td data-label={t('Asset')}>{row.assetName || row.assetId || '—'}</td>
                  <td data-label={t('Guest')}>{row.name || '—'}</td>
                  <td data-label={t('Status')}>{row.status || '—'}</td>
                  <td data-label={t('Gross total')} className="num"><Money value={row.gross} direction="neutral" /></td>
                  <td data-label={t('Received')} className="num"><Money value={row.received} direction="in" /></td>
                  <td data-label={t('Balance due')} className="num"><Money value={row.balance} direction="in" /></td>
                  <td data-label={t('Date basis')}>{row.dateSource === 'dueDate' ? t('Due date') : row.dateSource === 'arrival' ? t('Arrival (estimated)') : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 700, borderTop: '2px solid #cbd5e1' }}>
                <td>{t('Total')}</td>
                <td></td>
                <td></td>
                <td>{t('{count} booking(s)', { count: forecast.totals.count })}</td>
                <td className="num"><Money value={forecast.totals.gross} direction="neutral" /></td>
                <td className="num"><Money value={forecast.totals.received} direction="in" /></td>
                <td className="num"><Money value={forecast.totals.balance} direction="in" /></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {forecast.overdueRows.length > 0 && (
        <div className="table-wrap" style={{ marginTop: '1rem' }}>
          <h3 style={{ marginBottom: '0.5rem' }}>{t('Overdue (before today)')}</h3>
          <table className="report-table report-table-stack">
            <thead>
              <tr>
                <th>{t('Expected date')}</th>
                <th>{t('Asset')}</th>
                <th>{t('Guest')}</th>
                <th className="num">{t('Balance due')}</th>
                <th>{t('Date basis')}</th>
              </tr>
            </thead>
            <tbody>
              {forecast.overdueRows.map((row) => (
                <tr key={row.id}>
                  <td data-label={t('Expected date')}>{row.expectedDate}</td>
                  <td data-label={t('Asset')}>{row.assetName || '—'}</td>
                  <td data-label={t('Guest')}>{row.name || '—'}</td>
                  <td data-label={t('Balance due')} className="num"><Money value={row.balance} direction="in" /></td>
                  <td data-label={t('Date basis')}>{row.dateSource === 'dueDate' ? t('Due date') : row.dateSource === 'arrival' ? t('Arrival (estimated)') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted small" style={{ marginTop: '1rem' }}>
        {t('Calculation: balance = gross total − received. Includes Active/Paid bookings with balance > 0. Date uses due date when set, otherwise arrival date (estimated). Cancelled bookings excluded.')}
      </p>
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
    existing.grossTotal += Number(b.grossTotal ?? b.charge) || 0;
    existing.receivedTotal += Number(b.receivedTotal ?? b.received) || 0;
    existing.costsTotal += Number(b.costsTotal ?? b.commission) || 0;
    existing.passThroughTotal += Number(b.passThroughTotal ?? b.climateFee) || 0;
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
                  <td><Money value={row.grossTotal} direction="in" /></td>
                  <td><Money value={row.receivedTotal} direction="in" /></td>
                  <td><Money value={row.balance} direction={Number(row.balance) > 0 ? 'in' : 'neutral'} /></td>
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
                  <td><Money value={totals.grossTotal} direction="in" /></td>
                  <td><Money value={totals.receivedTotal} direction="in" /></td>
                  <td><Money value={totals.balance} direction={Number(totals.balance) > 0 ? 'in' : 'neutral'} /></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </details>
    </section>
  );
}
