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
} from '../bookingApi.js';
import { selectBookingsForReport, summarizeBookings } from '../reportLogic.js';

import { formatMoney, useLanguage } from '../i18n.jsx';

import { AppHeader } from './AppHeader.jsx';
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

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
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
            <SummaryCard label={t('Balance')} value={formatMoney(summary.balance, locale)} detail={t('Total charged less received, commission, and rental tax')} />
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


      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
    </main>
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
