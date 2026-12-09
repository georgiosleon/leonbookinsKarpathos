import { useEffect, useMemo, useRef, useState } from 'react';
import { getBookingMode, isBookableStatus, resourcesForMode } from '../bookingConfig.js';
import {
  getInitialBookingSaveMode,
  storeBookingSaveMode,
} from '../appConfig.js';
import {
  bookingToForm,
  getUnavailableRoomIds,
  hasAvailabilityConflict,
  nightsBetween,
  toBookingPayload,
} from '../bookingLogic.js';
import {
  deleteBooking as deleteBookingRequest,
  logout as logoutRequest,
  fetchAvailabilitySettings,
  fetchBookingAgencies,
  fetchBookings,
  fetchCustomerTypes,
  fetchGuestCountOptions,
  fetchResources,
  isAuthRedirectError,
  saveBooking,
  updateBooking,
} from '../bookingApi.js';
import { fetchMe } from '../usersApi.js';
import { BookingForm } from './BookingForm.jsx';
import { BookingTimeline } from './BookingTimeline.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { AppHeader } from './AppHeader.jsx';
import { useLanguage } from '../i18n.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function todayAsIsoDate() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function formatHeadingDate(value, locale) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return value ?? '';
  const [, year, month, day] = match;
  return new Intl.DateTimeFormat(locale).format(
    new Date(Number(year), Number(month) - 1, Number(day)),
  );
}

function emptyForm() {
  const today = todayAsIsoDate();
  return {
    name: '',
    numOfGuests: '',
    agency: '',
    roomId: '',
    customerTypeId: '',
    country: '',
    startDate: today,
    endDate: today,
    charge: '',
    commission: '',
    received: '',
    status: 'active',
    identification: '',
    afm: '',
    email: '',
    tel: '',
    voucher: '',
    taxRefNumber: '',
    invoiceNumber: '',
    platformReservationId: '',
    extraInfo: '',
  };
}

export function BookingPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const baseMode = useMemo(() => {
    const requestedMode = new URLSearchParams(window.location.search).get('type');
    return getBookingMode(requestedMode, allowedResourceTypes);
  }, [allowedResourceTypes]);
  const bookableTimelineRef = useRef(null);
  const cancelledTimelineRef = useRef(null);
  const [form, setForm] = useState(emptyForm);
  const [bookings, setBookings] = useState([]);
  const [me, setMe] = useState(null);
  const [resources, setResources] = useState([]);
  const [customerTypes, setCustomerTypes] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [guestCountOptions, setGuestCountOptions] = useState([]);
  const [availabilitySettings, setAvailabilitySettings] = useState({});
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteBooking, setConfirmDeleteBooking] = useState(null);
  const feedbackRef = useRef(null);
  const [saveMode, setSaveMode] = useState(getInitialBookingSaveMode);
  const [formVisible, setFormVisible] = useState(true);
  const [timelineNameFilter, setTimelineNameFilter] = useState('');
  const [timelineMatchIndex, setTimelineMatchIndex] = useState(0);
  const { language, locale, t } = useLanguage();
  const { currentUser } = useCurrentUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isOperator = currentUser?.role === 'OPERATOR';
  const canManageBookings = isAdmin || isOperator;
  const canSeeReports = isAdmin;


  function showError(message) {
    setError(message);
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchBookings(), fetchResources(), fetchAvailabilitySettings(), fetchCustomerTypes(), fetchBookingAgencies(), fetchGuestCountOptions()])
      .then(([loadedBookings, loadedResources, loadedAvailabilitySettings, loadedCustomerTypes, loadedAgencies, loadedGuestCounts]) => {
        if (active) {
          setBookings(loadedBookings);
          setResources(loadedResources);
          setAvailabilitySettings(loadedAvailabilitySettings);
          setCustomerTypes(loadedCustomerTypes);
          setAgencies(loadedAgencies);
          setGuestCountOptions(loadedGuestCounts);
          const requestedBookingId = new URLSearchParams(window.location.search).get('bookingId');
          if (requestedBookingId) {
            const match = loadedBookings.find((booking) => booking.id === requestedBookingId);
            if (match) {
              setSelectedBooking(match);
              setForm(bookingToForm(match));
            }
          }
        }
      })
      .catch((requestError) => {
        if (active && !isAuthRedirectError(requestError)) {
          showError(t('Could not load bookings: {error}', { error: requestError.message }));
        }
      });

    return () => {
      active = false;
    };
  }, [t]);

  useEffect(() => {
    let active = true;
    fetchMe()
      .then((user) => {
        if (active) setMe(user);
      })
      .catch(() => {
        if (active) setMe(null);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if ((error || notice) && feedbackRef.current) {
      feedbackRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    }
  }, [error, notice]);

  function resetForm() {
    setForm(emptyForm());
    setSelectedBooking(null);
    showError('');
    setNotice('');
    bookableTimelineRef.current?.clearSelection();
    cancelledTimelineRef.current?.clearSelection();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    showError('');
    setNotice('');

    const payload = toBookingPayload(form);
    if (!payload.name || !payload.roomId || !payload.agency || !payload.numOfGuests) {
      showError(t('Complete the required name, guest, agency, and resource fields.'));
      return;
    }
    if (!payload.startDate || !payload.endDate || nightsBetween(form.startDate, form.endDate) <= 0) {
      showError(t('The end date must be after the start date.'));
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      showError(t('Enter a valid email address.'));
      return;
    }
    const ignoredBookingId = saveMode === 'edit' ? selectedBooking?.id : null;
    const preventOverlap = availabilitySettings?.[baseMode.id] ?? true;
    if (preventOverlap && hasAvailabilityConflict(payload, bookings, ignoredBookingId)) {
      showError(t(mode.unavailableMessage));
      return;
    }

    setBusy(true);
    try {
      const isEditing = saveMode === 'edit' && selectedBooking;
      const savedBooking = isEditing
        ? await updateBooking({ ...payload, id: selectedBooking.id })
        : await saveBooking(payload);
      setBookings((current) => (
        isEditing
          ? current.map((booking) => booking.id === savedBooking.id ? savedBooking : booking)
          : [...current, savedBooking]
      ));
      if (isEditing) setSelectedBooking(savedBooking);
      if (isBookableStatus(savedBooking.status)) {
        setNotice(t(isEditing ? 'Booking updated.' : 'Booking saved.'));
      } else {
        setNotice(isEditing
          ? t('Cancelled booking updated.')
          : t('Cancelled booking saved and shown in the cancelled bookings timeline.'));
      }
    } catch (requestError) {
      showError(t('Could not save booking: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
  }

  function requestDeleteBooking(booking) {
    if (!booking) return;
    showError('');
    setNotice('');
    setConfirmDeleteBooking(booking);
  }

  async function confirmDeleteBookingAction() {
    const booking = confirmDeleteBooking;
    if (!booking) return;
    setConfirmDeleteBooking(null);
    try {
      await deleteBookingRequest(booking.id);
      setBookings((current) => current.filter((item) => item.id !== booking.id));
      setSelectedBooking((current) => current?.id === booking.id ? null : current);
      setNotice(t('Booking deleted.'));
    } catch (requestError) {
      showError(t('Could not delete booking: {error}', { error: requestError.message }));
    }
  }

  function handleSelect(booking) {
    setSelectedBooking(booking);
    setForm(bookingToForm(booking));
    showError('');
    setNotice('');
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(booking.startDate ?? '');
    if (m) {
      const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
      bookableTimelineRef.current?.moveToDate(date);
      cancelledTimelineRef.current?.moveToDate(date);
    }
  }

  function handleDateNavigation(action) {
    if (action === 'today') {
      bookableTimelineRef.current?.moveToToday();
      cancelledTimelineRef.current?.moveToToday();
      return;
    }
    if (action === 'goto') {
      const [year, month, day] = form.startDate.split('-').map(Number);
      const date = new Date(year, month - 1, day, 12);
      bookableTimelineRef.current?.moveToDate(date);
      cancelledTimelineRef.current?.moveToDate(date);
      return;
    }
    bookableTimelineRef.current?.shiftDays(action);
    cancelledTimelineRef.current?.shiftDays(action);
  }

  function handleSaveModeChange() {
    const nextMode = saveMode === 'edit' ? 'create' : 'edit';
    setSaveMode(storeBookingSaveMode(nextMode));
    setNotice('');
  }

  async function handleLogout() {
    showError('');
    try {
      await logoutRequest();
    } catch (requestError) {
      showError(t('Could not sign out: {error}', { error: requestError.message }));
    }
  }

  const mode = useMemo(() => ({
    ...baseMode,
    resources: resourcesForMode(resources, baseMode),
    agencies: agencies.length
      ? agencies.map((a) => ({ id: a.id, text: a.name, active: a.active !== false, displayOrder: a.displayOrder ?? null }))
      : baseMode.agencies,
    guestCounts: guestCountOptions.length
      ? guestCountOptions.map((g) => ({ value: g.value, label: g.label || `${g.value}P`, active: g.active !== false, displayOrder: g.displayOrder ?? null }))
      : (Array.isArray(baseMode.guestCounts) ? baseMode.guestCounts : [1, 2, 3, 4, 5, 6]).map((v) => (typeof v === 'number' ? { value: v, label: `${v}P`, active: true, displayOrder: v } : { ...v, label: v.label || `${v.value}P` })),
  }), [baseMode, resources, agencies, guestCountOptions]);

  const unavailableRoomIds = useMemo(() => getUnavailableRoomIds({
    startDate: form.startDate,
    endDate: form.endDate,
    bookings,
    roomIds: mode.resources.map((r) => r.id),
    ignoredBookingId: selectedBooking?.id ?? null,
  }), [form.startDate, form.endDate, bookings, mode.resources, selectedBooking?.id]);

  const timelineBookings = useMemo(() => {
    const q = timelineNameFilter.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) => [b.name, b.tel, b.email]
      .some((v) => String(v ?? '').toLowerCase().includes(q)));
  }, [bookings, timelineNameFilter]);

  const timelineMatches = useMemo(() => {
    const q = timelineNameFilter.trim();
    if (!q) return [];
    return timelineBookings
      .map((b) => {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(b.startDate ?? '');
        if (!m) return null;
        return { id: b.id, date: new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12), name: String(b.name ?? '') };
      })
      .filter(Boolean)
      .sort((a, b) => a.date.getTime() - b.date.getTime() || a.name.localeCompare(b.name));
  }, [timelineBookings, timelineNameFilter]);

  useEffect(() => {
    const q = timelineNameFilter.trim();
    if (!q || timelineMatches.length === 0) return;
    const safeIndex = ((timelineMatchIndex % timelineMatches.length) + timelineMatches.length) % timelineMatches.length;
    const target = timelineMatches[safeIndex];
    if (!target) return;
    bookableTimelineRef.current?.moveToDate(target.date);
    cancelledTimelineRef.current?.moveToDate(target.date);
  }, [timelineNameFilter, timelineMatches, timelineMatchIndex]);

  function handleTimelineNameFilterChange(value) {
    setTimelineNameFilter(value);
    setTimelineMatchIndex(0);
  }

  function handleNextTimelineMatch() {
    if (timelineMatches.length === 0) return;
    setTimelineMatchIndex((i) => (i + 1) % timelineMatches.length);
  }

  const safeMatchIndex = timelineMatches.length === 0
    ? 0
    : ((timelineMatchIndex % timelineMatches.length) + timelineMatches.length) % timelineMatches.length;
  const timelineSearchActive = timelineNameFilter.trim().length > 0;
  const timelineEmptyMessage = timelineSearchActive
    ? t('No matches for “{query}”.', { query: timelineNameFilter.trim() })
    : undefined;
  const selectedHiddenByFilter = timelineSearchActive && selectedBooking && !timelineBookings.some((b) => b.id === selectedBooking.id);

  return (
    <main className="app-shell">
      <AppHeader
        currentPage={mode.id}
        modeId={mode.id}
        isAdmin={isAdmin}
        canAccessReports={canSeeReports}
        currentUser={me}
        onLogout={handleLogout}
        allowedResourceTypes={allowedResourceTypes}
      />

      <section className="panel" aria-label={t('Booking details')}>
        <div className="panel-heading">
          <div>
            <p className="booking-details-summary" aria-live="polite">
              {form.name.trim() && <span><strong>{t('Name')}:</strong> {form.name.trim()}</span>}
              {form.startDate && <span><strong>{t('From')}:</strong> {formatHeadingDate(form.startDate, locale)}</span>}
              {form.endDate && <span><strong>{t('To')}:</strong> {formatHeadingDate(form.endDate, locale)}</span>}
              {form.tel.trim() && <span><strong>{t('Telephone')}:</strong> {form.tel.trim()}</span>}
            </p>
          </div>
          <div className="booking-form-heading-actions">
            <div className="booking-form-toggle-actions">
              <button
                type="button"
                className="button button-muted icon-toggle"
                aria-expanded={formVisible}
                aria-controls="booking-form"
                onClick={() => setFormVisible((visible) => !visible)}
              >
                <span aria-hidden="true">{formVisible ? '▾' : '▸'}</span>
                <span>{formVisible ? t('Hide form') : t('Show form')}</span>
              </button>
              {canManageBookings ? (
                <button
                  type="button"
                  className="button button-muted save-mode-toggle icon-toggle"
                  aria-pressed={saveMode === 'edit'}
                  onClick={handleSaveModeChange}
                  title={saveMode === 'edit' ? t('Switch to create new booking') : t('Switch to update selected booking')}
                >
                  <span aria-hidden="true">{saveMode === 'edit' ? '✏️' : '➕'}</span>
                  <span>{saveMode === 'edit' ? t('Mode: update selected') : t('Mode: create new')}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div ref={feedbackRef} aria-live="polite">
          {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          {notice && <p className="feedback feedback-success" role="status">{notice}</p>}
        </div>

        <div id="booking-form" hidden={!formVisible}>
          <BookingForm
            mode={mode}
            form={form}
            onChange={setForm}
            onSubmit={handleSubmit}
            onReset={resetForm}
            onDeleteSelected={requestDeleteBooking}
            selectedBooking={selectedBooking}
            saveMode={saveMode}
            busy={busy}
            canManage={canManageBookings}
            customerTypes={customerTypes}
            unavailableRoomIds={unavailableRoomIds}
          />
        </div>

        <div className="toolbar" aria-label={t('Timeline controls')} style={{ alignItems: 'end', flexWrap: 'wrap' }}>
          <label className="field" style={{ minWidth: '220px' }}>
            <span>{t('Search in list')}</span>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="search"
                value={timelineNameFilter}
                onChange={(event) => handleTimelineNameFilterChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    handleTimelineNameFilterChange('');
                  }
                }}
                placeholder={t('Search name, phone or email…')}
              />
              {timelineSearchActive && (
                <button
                  type="button"
                  className="button button-muted"
                  onClick={() => handleTimelineNameFilterChange('')}
                  aria-label={t('Clear search')}
                  title={t('Clear search')}
                >
                  {t('Clear')}
                </button>
              )}
            </div>
          </label>
          <div className="field" aria-live="polite" style={{ minWidth: '140px' }}>
            <span>{timelineSearchActive ? t('{index}/{count} found', { index: timelineMatches.length === 0 ? 0 : safeMatchIndex + 1, count: timelineMatches.length }) : '\u00A0'}</span>
            <button
              type="button"
              className="button button-muted"
              onClick={handleNextTimelineMatch}
              disabled={timelineMatches.length < 2}
            >
              {t('Next >')}
            </button>
          </div>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation('goto')}>{t('Go to form start date')}</button>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation('today')}>{t('Today')}</button>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation(-90)}>{t('90 days back')}</button>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation(-30)}>{t('30 days back')}</button>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation(30)}>{t('30 days forward')}</button>
          <button type="button" className="button button-muted" onClick={() => handleDateNavigation(90)}>{t('90 days forward')}</button>
        </div>
        {selectedHiddenByFilter && (
          <p className="form-note" role="status" style={{ marginTop: '12px' }}>
            {t('Selected booking is hidden by current filter.')}
          </p>
        )}
      </section>

      <BookingTimeline
        ref={bookableTimelineRef}
        mode={mode}
        bookings={timelineBookings}
        timelineType="bookable"
        title={t('Rooms availability')}
        description={t('Select a booking to load its details. Drag the timeline to move through dates.')}
        onSelect={handleSelect}
        onRequestDelete={requestDeleteBooking}
        onError={showError}
        canDelete={canManageBookings}
        emptyMessage={timelineEmptyMessage}
      />

      <BookingTimeline
        ref={cancelledTimelineRef}
        mode={mode}
        bookings={timelineBookings}
        timelineType="cancelled"
        title={t('Cancelled bookings')}
        description={t('Cancelled reservations are listed separately and do not block availability.')}
        onSelect={handleSelect}
        onRequestDelete={requestDeleteBooking}
        onError={showError}
        canDelete={canManageBookings}
        emptyMessage={timelineEmptyMessage}
      />

      <ConfirmDialog
        title={t('Delete booking')}
        message={confirmDeleteBooking ? t('Delete booking for {name}?', { name: confirmDeleteBooking.name || '' }) + ' ' + t('This action cannot be undone.') : ''}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        onConfirm={confirmDeleteBookingAction}
        onCancel={() => setConfirmDeleteBooking(null)}
      />
    </main>
  );
}
