import { useEffect, useMemo, useState } from 'react';
import { getBookingMode } from '../bookingConfig.js';
import { useOptions } from '../optionsContext.jsx';
import { bookingToForm, europeanToIsoDate, toBookingPayload } from '../bookingLogic.js';
import { fetchBookings, isAuthRedirectError, logout, updateAssetHousekeeping, updateBooking } from '../bookingApi.js';
import { buildCashForecast } from '../reportLogic.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function todayIso() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

function isBookable(booking) {
  return booking?.status === 'active' || booking?.status === 'paid';
}

function paymentStatusOf(booking) {
  const balance = Number(booking?.balance ?? 0);
  const received = Number(booking?.received ?? 0);
  if (balance <= 0) return 'paid';
  if (received > 0) return 'partial';
  return 'unpaid';
}

function isOverdue(booking, today) {
  const due = europeanToIsoDate(booking?.dueDate);
  return !!due && due < today && Number(booking?.balance ?? 0) > 0 && (booking?.status === 'active' || booking?.status === 'paid');
}

function missingContact(booking) {
  return !String(booking?.tel ?? '').trim() && !String(booking?.email ?? '').trim();
}

export function DashboardPage({ allowedResourceTypes } = {}) {
  const { config, options, visibleResourceTypes, hasAssets, optionsLoaded } = useOptions();
  const types = (allowedResourceTypes && allowedResourceTypes.length ? allowedResourceTypes : (visibleResourceTypes || []));
  const noAssets = optionsLoaded && !hasAssets;
  const mode = useMemo(() => getBookingMode(new URLSearchParams(window.location.search).get('type'), types, config), [types, config]);
  const [bookings, setBookings] = useState([]);
  const [resources, setResources] = useState(options.assets || []);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyRoomId, setBusyRoomId] = useState(null);
  const [markPaidBooking, setMarkPaidBooking] = useState(null);
  const [markPaidBusy, setMarkPaidBusy] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const { locale, t } = useLanguage();
  const { currentUser } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isOperator = currentUser?.role === 'OPERATOR';
  const canManageHousekeeping = isAdmin || isOperator;
  const canManageBookings = isAdmin || isOperator;
  const isCoarsePointer = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches;
  const canAccessReports = isAdmin;
  const today = todayIso();

  useEffect(() => {
    let active = true;
    fetchBookings()
      .then((b) => { if (active) { setBookings(b); setLastUpdated(new Date()); } })
      .catch((e) => { if (active && !isAuthRedirectError(e)) setError(t('Could not load bookings: {error}', { error: e.message })); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t]);

  useEffect(() => { setResources(options.assets || []); }, [options.assets]);

  const modeWithResources = useMemo(() => ({ ...mode, resources: mode.resources.map((r) => {
    const asset = resources.find((a) => a.id === r.id);
    return asset ? { ...r, housekeepingStatus: asset.housekeepingStatus || 'CLEAN' } : r;
  }) }), [mode, resources]);
  const assetNameById = useMemo(() => new Map(modeWithResources.resources.map((r) => [r.id, r.text])), [modeWithResources]);

  const activeBookings = useMemo(() => bookings.filter((b) => isBookable(b) && modeWithResources.resources.some((r) => r.id === b.assetId)), [bookings, modeWithResources]);

  const cashForecast = useMemo(() => buildCashForecast(bookings, { today: new Date(), horizon: '1m', assetType: mode.id }), [bookings, mode.id]);

  const arrivals = useMemo(() => activeBookings.filter((b) => europeanToIsoDate(b.startDate) === today)
    .sort((a, b) => String(assetNameById.get(a.assetId) || '').localeCompare(String(assetNameById.get(b.assetId) || ''))), [activeBookings, today, assetNameById]);
  const departures = useMemo(() => activeBookings.filter((b) => europeanToIsoDate(b.endDate) === today)
    .sort((a, b) => String(assetNameById.get(a.assetId) || '').localeCompare(String(assetNameById.get(b.assetId) || ''))), [activeBookings, today, assetNameById]);
  const stayovers = useMemo(() => activeBookings.filter((b) => {
    const s = europeanToIsoDate(b.startDate); const e = europeanToIsoDate(b.endDate);
    return s && e && s < today && today < e;
  }).sort((a, b) => String(assetNameById.get(a.assetId) || '').localeCompare(String(assetNameById.get(b.assetId) || ''))), [activeBookings, today, assetNameById]);

  const needsAttention = useMemo(() => activeBookings.flatMap((b) => {
    const reasons = [];
    const ps = paymentStatusOf(b);
    if (ps !== 'paid') reasons.push(ps === 'partial' ? t('Partially paid') : t('Unpaid'));
    if (isOverdue(b, today)) reasons.push(t('Overdue balance'));
    if (missingContact(b)) reasons.push(t('Missing contact details'));
    if (reasons.length === 0) return [];
    return [{ booking: b, reasons, balance: Number(b.balance ?? 0), dueDate: b.dueDate || '' }];
  }).sort((a, b) => b.balance - a.balance || String(a.booking.name || '').localeCompare(String(b.booking.name || ''))), [activeBookings, t, today]);

  const turnoverRows = useMemo(() => {
    const byRoom = new Map();
    for (const room of modeWithResources.resources) {
      byRoom.set(room.id, { room, departures: [], arrivals: [], stayovers: [] });
    }
    for (const b of activeBookings) {
      const row = byRoom.get(b.assetId);
      if (!row) continue;
      const start = europeanToIsoDate(b.startDate);
      const end = europeanToIsoDate(b.endDate);
      if (end === today) row.departures.push(b);
      if (start === today) row.arrivals.push(b);
      if (start && end && start < today && today < end) row.stayovers.push(b);
    }
    return Array.from(byRoom.values())
      .map((row) => {
        const housekeepingStatus = row.room.housekeepingStatus || 'CLEAN';
        const needsTurnover = row.departures.length > 0;
        const hasArrival = row.arrivals.length > 0;
        const backToBack = needsTurnover && hasArrival;
        const notReady = hasArrival && housekeepingStatus !== 'CLEAN';
        const dirtyAfterCheckout = needsTurnover && housekeepingStatus === 'CLEAN';
        const priority = backToBack ? 3 : (notReady || needsTurnover ? 2 : (housekeepingStatus === 'DIRTY' ? 1 : 0));
        return { ...row, housekeepingStatus, needsTurnover, hasArrival, backToBack, notReady, dirtyAfterCheckout, priority };
      })
      .filter((row) => row.needsTurnover || row.hasArrival || row.housekeepingStatus === 'DIRTY' || row.stayovers.length > 0)
      .sort((a, b) => b.priority - a.priority || String(a.room.text || '').localeCompare(String(b.room.text || '')));
  }, [modeWithResources, activeBookings, today]);

  async function handleLogout() {
    setError('');
    try { await logout(); } catch (e) { setError(t('Could not sign out: {error}', { error: e.message })); }
  }

  async function handleHousekeepingChange(room, housekeepingStatus) {
    setError('');
    setNotice('');
    setBusyRoomId(room.id);
    try {
      const updated = await updateAssetHousekeeping(room.id, housekeepingStatus);
      setResources((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(t('Housekeeping status updated for {room}.', { room: updated.name || room.text || room.name }));
    } catch (e) {
      setError(t('Could not update housekeeping status: {error}', { error: e.message }));
    } finally {
      setBusyRoomId(null);
    }
  }

  async function markDepartedDirty() {
    const targets = turnoverRows.filter((row) => row.needsTurnover && row.housekeepingStatus !== 'DIRTY');
    if (targets.length === 0) { setNotice(t('No departed rooms need marking dirty.')); return; }
    setError(''); setNotice(''); setBusyRoomId('__bulk__');
    try {
      const updatedRooms = await Promise.all(targets.map((row) => updateAssetHousekeeping(row.room.id, 'DIRTY')));
      setResources((current) => {
        const byId = new Map(updatedRooms.map((r) => [r.id, r]));
        return current.map((item) => byId.get(item.id) || item);
      });
      setNotice(t('Marked {count} departed room(s) as dirty.', { count: updatedRooms.length }));
    } catch (e) {
      setError(t('Could not update housekeeping status: {error}', { error: e.message }));
    } finally { setBusyRoomId(null); }
  }

  function statusLabel(status) {
    if (status === 'DIRTY') return `🧹 ${t('Dirty')}`;
    return `✅ ${t('Clean')}`;
  }

  function BookingTable({ items, emptyLabel, showReason = false, guestLast = false, allowMarkPaid = false }) {
    if (loading) return <p className="feedback" role="status">{t('Loading booking data…')}</p>;
    if (!items.length) return <p className="timeline-empty">{emptyLabel}</p>;
    const guestHeader = <th>{t('Guest')}</th>;
    const guestCell = (booking) => <td>{booking.name || '—'}</td>;
    const reasonTone = (reason) => {
      if (reason === t('Overdue balance')) return 'danger';
      if (reason === t('Unpaid') || reason === t('Partially paid')) return 'warn';
      return 'muted';
    };
    return (
      <div className="report-table-wrap" role="region" tabIndex="0">
        <table className="report-table report-table-stack">
          <thead>
            <tr>
              <th>{t('Actions')}</th>
              {!guestLast && guestHeader}
              <th>{t(mode.resourceLabel)}</th>
              <th>{t('Dates')}</th>
              <th className="num">{t('Balance')}</th>
              {showReason && <th>{t('Due date')}</th>}
              {showReason && <th>{t('Reason')}</th>}
              {guestLast && guestHeader}
            </tr>
          </thead>
          <tbody>
            {items.map(({ booking, reasons }) => {
              const balance = Number(booking.balance ?? 0);
              return (
              <tr key={booking.id}>
                <td data-label={t('Actions')}>
                  <div className="action-row">
                    <a
                      className="button button-muted"
                      href={`/?type=${mode.id}&bookingId=${encodeURIComponent(booking.id)}`}
                      title={isCoarsePointer ? undefined : [
                        `${t('Guest')}: ${booking.name || '—'}`,
                        `${t(mode.resourceLabel)}: ${assetNameById.get(booking.assetId) || booking.assetName || booking.assetId || '—'}`,
                        `${t('Dates')}: ${booking.startDate || '—'} → ${booking.endDate || '—'}`,
                        `${t('Status')}: ${booking.status || '—'}`,
                        `${t('Balance')}: ${formatMoney(Number(booking.balance ?? 0), locale)}`,
                        showReason && reasons?.length ? `${t('Reason')}: ${reasons.join(', ')}` : null,
                      ].filter(Boolean).join(' | ')}
                    >{t('Open')}</a>
                    {allowMarkPaid && canManageBookings && balance > 0 && (
                      <button type="button" className="button button-primary" onClick={() => setMarkPaidBooking(booking)} disabled={markPaidBusy}>
                        {t('Mark paid')}
                      </button>
                    )}
                  </div>
                </td>
                {!guestLast && <td data-label={t('Guest')}>{booking.name || '—'}</td>}
                <td data-label={t(mode.resourceLabel)}>{assetNameById.get(booking.assetId) || booking.assetName || booking.assetId || '—'}</td>
                <td data-label={t('Dates')}>{booking.startDate} → {booking.endDate}</td>
                <td data-label={t('Balance')} className="num">{balance > 0 ? <span className="status-badge status-badge-warn">{formatMoney(balance, locale)}</span> : <span className="status-badge status-badge-success">{formatMoney(balance, locale)}</span>}</td>
                {showReason && <td data-label={t('Due date')}>{booking.dueDate || '—'}</td>}
                {showReason && <td data-label={t('Reason')}><div className="badge-row">{(reasons || []).map((reason) => <span key={reason} className={`status-badge status-badge-${reasonTone(reason)}`}>{reason}</span>)}</div></td>}
                {guestLast && <td data-label={t('Guest')}>{booking.name || '—'}</td>}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  async function confirmMarkPaid() {
    const booking = markPaidBooking;
    if (!booking) return;
    setMarkPaidBusy(true); setError(''); setNotice('');
    try {
      const form = bookingToForm(booking);
      const balance = Math.max(0, Number(booking.balance ?? 0));
      form.status = 'paid';
      form.payments = [
        ...form.payments,
        { paymentDate: today, amount: balance.toFixed(2), method: 'Cash', note: '' },
      ];
      const payload = { ...toBookingPayload(form), id: booking.id };
      const updated = await updateBooking(payload);
      setBookings((current) => current.map((b) => b.id === updated.id ? updated : b));
      setNotice(t('Booking marked as fully paid: {name}.', { name: updated.name || booking.name || booking.id }));
      setMarkPaidBooking(null);
    } catch (e) {
      setError(t('Could not mark booking as paid: {error}', { error: e.message }));
    } finally {
      setMarkPaidBusy(false);
    }
  }

  function focusDashboardSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.add('panel-focus');
    window.setTimeout(() => el.classList.remove('panel-focus'), 1200);
  }

  return (
    <main className="app-shell">
      <AppHeader currentPage="dashboard" modeId={mode.id} isAdmin={isAdmin} canAccessReports={canAccessReports} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={types} />
      <PageHelp pageId="dashboard" />
      {noAssets && (
        <section className="panel"><div className="panel-heading"><div><h2>{t('No assets yet')}</h2><p>{isAdmin ? t('Create your first asset to start booking.') : t('No assets configured yet. Ask an admin to add one.')}</p></div>{isAdmin && <a className="button button-primary" href="/?page=booking-options">{t('Add asset')}</a>}</div></section>
      )}
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}

      <section className="panel" aria-label={t('Dashboard')}>
        <div className="panel-heading">
          <div>
            <h2>{t('Dashboard')}</h2>
            <p>{t('Operations overview for today.')} ({today})</p>
          </div>
          {lastUpdated && <p className="field-hint">{t('Last updated')}: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
        </div>
        <div className="report-summary-grid">
          <button type="button" className="report-summary-card report-summary-card-button" onClick={() => focusDashboardSection('dashboard-arrivals')}>
            <p className="report-summary-label">{t('Arrivals today')}</p>
            <p className="report-summary-value">{arrivals.length}</p>
          </button>
          <button type="button" className="report-summary-card report-summary-card-button" onClick={() => focusDashboardSection('dashboard-departures')}>
            <p className="report-summary-label">{t('Departures today')}</p>
            <p className="report-summary-value">{departures.length}</p>
          </button>
          <button type="button" className="report-summary-card report-summary-card-button" onClick={() => focusDashboardSection('dashboard-stayovers')}>
            <p className="report-summary-label">{t('Stayovers')}</p>
            <p className="report-summary-value">{stayovers.length}</p>
          </button>
          <button type="button" className="report-summary-card report-summary-card-button" onClick={() => focusDashboardSection('dashboard-attention')}>
            <p className="report-summary-label">{t('Needs attention')}</p>
            <p className="report-summary-value">{needsAttention.length}</p>
          </button>
          <a className="report-summary-card report-summary-card-button" href={`/?page=reports&type=${encodeURIComponent(mode.id)}`} onClick={(e)=>{e.preventDefault(); window.history.pushState({},'',`/?page=reports&type=${encodeURIComponent(mode.id)}`); window.dispatchEvent(new PopStateEvent('popstate')); try{localStorage.setItem('reports.section','cash');}catch{}}} style={{textDecoration:'none', color:'inherit'}}>
            <p className="report-summary-label">{t('Expected in (30 days)')}</p>
            <p className="report-summary-value"><span style={{color:'#15803d', fontWeight:800, marginRight:'0.25rem'}}>↑</span>{formatMoney(cashForecast.totals.balance, locale)}</p>
            <p className="field-hint">{t('{count} booking(s)', { count: cashForecast.totals.count })}</p>
          </a>
          <a className="report-summary-card report-summary-card-button" href={`/?page=reports&type=${encodeURIComponent(mode.id)}`} onClick={(e)=>{e.preventDefault(); window.history.pushState({},'',`/?page=reports&type=${encodeURIComponent(mode.id)}`); window.dispatchEvent(new PopStateEvent('popstate')); try{localStorage.setItem('reports.section','cash');}catch{}}} style={{textDecoration:'none', color:'inherit'}}>
            <p className="report-summary-label">{t('Overdue balance')}</p>
            <p className="report-summary-value"><span style={{color: cashForecast.overdueTotals.balance > 0 ? '#dc2626' : '#64748b', fontWeight:800, marginRight:'0.25rem'}}>{cashForecast.overdueTotals.balance > 0 ? '↓' : '•'}</span>{formatMoney(cashForecast.overdueTotals.balance, locale)}</p>
            <p className="field-hint">{t('{count} overdue booking(s)', { count: cashForecast.overdueTotals.count })}</p>
          </a>
        </div>
      </section>

      {mode.housekeeping && (
      <section className="panel" aria-label={t('Housekeeping / turnover today')}>
        <div className="panel-heading">
          <div>
            <h2>🧹 {t('Housekeeping / turnover today')}</h2>
            <p>{t('Track room cleaning status and today’s check-outs/check-ins.')}</p>
          </div>
          {canManageHousekeeping && (
            <div className="report-actions">
              <button type="button" className="button button-muted" onClick={markDepartedDirty} disabled={busyRoomId === '__bulk__'}>
                {t('Mark departed rooms dirty')}
              </button>
            </div>
          )}
        </div>
        {loading ? <p className="feedback" role="status">{t('Loading booking data…')}</p> : turnoverRows.length === 0 ? (
          <p className="timeline-empty">{t('No housekeeping turnover items for today.')}</p>
        ) : (
          <div className="report-table-wrap" role="region" tabIndex="0">
            <table className="report-table">
              <thead>
                <tr>
                  {canManageHousekeeping && <th>{t('Actions')}</th>}
                  <th>{t(mode.resourceLabel)}</th>
                  <th>{t('Housekeeping')}</th>
                  <th>{t('Departures today')}</th>
                  <th>{t('Arrivals today')}</th>
                  <th>{t('Stayovers')}</th>
                  <th>{t('Notes')}</th>
                </tr>
              </thead>
              <tbody>
                {turnoverRows.map((row) => {
                  const notes = [];
                  if (row.backToBack) notes.push(t('Back-to-back turnover'));
                  else if (row.needsTurnover) notes.push(t('Checkout today'));
                  if (row.hasArrival) notes.push(t('Arrival today'));
                  if (row.notReady) notes.push(t('Not ready for arrival'));
                  if (row.dirtyAfterCheckout) notes.push(t('Needs cleaning after checkout'));
                  return (
                    <tr key={row.room.id}>
                      {canManageHousekeeping && (
                        <td>
                          <div className="action-row">
                            {(options.housekeepingStatuses || []).map((option) => {
                              const status = option.id;
                              const isCurrent = row.housekeepingStatus === status;
                              return (
                                <button
                                  key={status}
                                  type="button"
                                  className={`button ${isCurrent ? 'button-primary' : 'button-muted'}`}
                                  disabled={busyRoomId === row.room.id || isCurrent}
                                  aria-pressed={isCurrent}
                                  onClick={() => handleHousekeepingChange(row.room, status)}
                                >
                                  {statusLabel(status)}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      )}
                      <td>{row.room.text}</td>
                      <td><span className={`status-badge ${row.housekeepingStatus === 'DIRTY' ? 'status-badge-warn' : 'status-badge-success'}`}>{statusLabel(row.housekeepingStatus)}</span></td>
                      <td>{row.departures.length}</td>
                      <td>{row.arrivals.length}</td>
                      <td>{row.stayovers.length}</td>
                      <td>{notes.join(' · ') || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}

      <section id="dashboard-arrivals" className="panel" aria-label={t('Arrivals today')}>
        <div className="panel-heading"><div><h2>{t('Arrivals today')}</h2></div></div>
        <BookingTable items={arrivals.map((b) => ({ booking: b }))} emptyLabel={t('No arrivals today.')} />
      </section>

      <section id="dashboard-departures" className="panel" aria-label={t('Departures today')}>
        <div className="panel-heading"><div><h2>{t('Departures today')}</h2></div></div>
        <BookingTable items={departures.map((b) => ({ booking: b }))} emptyLabel={t('No departures today.')} />
      </section>

      <section id="dashboard-stayovers" className="panel" aria-label={t('Stayovers')}>
        <div className="panel-heading"><div><h2>{t('Stayovers')}</h2></div></div>
        <BookingTable items={stayovers.map((b) => ({ booking: b }))} emptyLabel={t('No stayovers.')} />
      </section>

      <section id="dashboard-attention" className="panel" aria-label={t('Needs attention')}>
        <div className="panel-heading"><div><h2>{t('Needs attention')}</h2><p>{t('Unpaid / partial bookings')} · {t('Overdue balance')} · {t('Missing contact details')}</p></div></div>
        <BookingTable items={needsAttention} emptyLabel={t('No issues found.')} showReason guestLast allowMarkPaid />
      </section>

      <ConfirmDialog
        title={t('Mark as fully paid')}
        message={markPaidBooking ? t('Mark booking "{name}" as fully paid? This will set Received = Charge - Commission and Balance = 0.', { name: markPaidBooking.name || markPaidBooking.id }) : ''}
        confirmLabel={markPaidBusy ? t('Saving…') : t('Mark paid')}
        cancelLabel={t('Cancel')}
        tone="primary"
        onConfirm={confirmMarkPaid}
        onCancel={() => { if (!markPaidBusy) setMarkPaidBooking(null); }}
      />
    </main>
  );
}