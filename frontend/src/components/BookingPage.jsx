import { useEffect, useMemo, useRef, useState } from 'react';
import { AGENCY_EMOJIS, getBookingMode, resourcesForMode } from '../bookingConfig.js';
import { storeBookingSaveMode } from '../appConfig.js';
import {
  bookingToForm,
  defaultDueDateForEndDate,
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
import { PageHelp } from './PageHelp.jsx';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { useCurrentUser } from '../useCurrentUser.js';

function todayAsIsoDate() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function emptyForm() {
  const today = todayAsIsoDate();
  return {
    name: '',
    numOfGuests: 1,
    agency: 'direct',
    roomId: '',
    customerTypeId: 'NORMAL',
    country: '',
    startDate: today,
    endDate: today,
    grossTotal: '',
    dueDate: defaultDueDateForEndDate(today),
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
    payments: [],
    costs: [],
    passThroughs: [],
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
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmLoadBooking, setConfirmLoadBooking] = useState(null);
  const [confirmUpdate, setConfirmUpdate] = useState(null);
  const feedbackRef = useRef(null);
  const formTopRef = useRef(null);
  const [saveMode, setSaveMode] = useState('create');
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
    setSaveMode(storeBookingSaveMode('create'));
    bookableTimelineRef.current?.clearSelection();
    cancelledTimelineRef.current?.clearSelection();
  }

  function isFormDirty() {
    const baseline = selectedBooking ? bookingToForm(selectedBooking) : emptyForm();
    return Object.keys(baseline).some((key) => String(form[key] ?? '') !== String(baseline[key] ?? ''));
  }

  function requestReset() {
    showError('');
    setNotice('');
    if (isFormDirty()) {
      setConfirmResetOpen(true);
      return;
    }
    resetForm();
  }

  const startNewBookingRef = useRef(() => {});
  startNewBookingRef.current = () => {
    if (!canManageBookings) return;
    setFormVisible(true);
    if (isFormDirty()) {
      setConfirmResetOpen(true);
      return;
    }
    resetForm();
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (String(event.key).toLowerCase() !== 'a') return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      event.preventDefault();
      startNewBookingRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (String(event.key).toLowerCase() !== 's') return;
      if (event.target?.isContentEditable) return;
      const formContainer = document.getElementById('booking-form');
      if (!formContainer || formContainer.hidden) return;
      event.preventDefault();
      formContainer.querySelector('form')?.requestSubmit();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (String(event.key).toLowerCase() !== 'f') return;
      event.preventDefault();
      document.getElementById('timeline-search')?.focus();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  function displayValueForChange(key, value) {
    const v = String(value ?? '');
    if (key === 'roomId') return mode.resources.find((r) => r.id === v)?.text || v || '—';
    if (key === 'agency') { const a = mode.agencies.find((x) => x.id === v); return a ? `${a.emoji ? a.emoji + ' ' : ''}${t(a.text)}` : (v || '—'); }
    if (key === 'customerTypeId') { const ct = customerTypes.find((x) => x.id === v); return ct ? `${ct.emoji ? ct.emoji + ' ' : ''}${ct.name}` : (v || '—'); }
    if (key === 'status') { const st = mode.statuses.find((x) => x.id === v); return st ? `${st.emoji ? st.emoji + ' ' : ''}${t(st.text)}` : (v || '—'); }
    if (key === 'numOfGuests') return v ? `${v}P` : '—';
    if (Array.isArray(value)) {
      const total = value.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return `${value.length} × ${formatMoney(total, locale)}`;
    }
    return v || '—';
  }

  function normalizeLineItems(rows) {
    return (rows || []).map((row) => JSON.stringify([
      row.paymentDate ?? row.costDate ?? '',
      row.amount ?? '',
      row.method ?? row.category ?? row.name ?? '',
      row.note ?? '',
      row.sourceRuleId ?? '',
    ])).join('|');
  }

  function bookingChanges(currentForm, originalBooking) {
    const original = bookingToForm(originalBooking);
    const labels = {
      name: t('Name'),
      numOfGuests: t('Guests'),
      agency: t('Agency'),
      roomId: t('Room'),
      customerTypeId: t('Customer type'),
      country: t('Country'),
      startDate: t('From'),
      endDate: t('To'),
      grossTotal: t('Gross total (€)'),
      dueDate: t('Balance due date'),
      status: t('Status'),
      identification: t('Passport / ID'),
      afm: t('Tax number (ΑΦΜ)'),
      email: t('Email'),
      tel: t('Telephone'),
      voucher: t('Voucher'),
      taxRefNumber: t('Tax reference'),
      invoiceNumber: t('Invoice number'),
      platformReservationId: t('Platform reservation ID'),
      extraInfo: t('Notes'),
      payments: t('Payments received'),
      costs: t('Costs (owner)'),
      passThroughs: t('Pass-throughs'),
    };
    return Object.keys(labels)
      .filter((key) => (
        ['payments', 'costs', 'passThroughs'].includes(key)
          ? normalizeLineItems(currentForm[key]) !== normalizeLineItems(original[key])
          : String(currentForm[key] ?? '') !== String(original[key] ?? '')
      ))
      .map((key) => ({ key, label: labels[key], from: displayValueForChange(key, original[key]), to: displayValueForChange(key, currentForm[key]) }));
  }

  async function performSave(payload, isEditing) {
    setBusy(true);
    try {
      const savedBooking = isEditing
        ? await updateBooking({ ...payload, id: selectedBooking.id })
        : await saveBooking(payload);
      setBookings((current) => (
        isEditing
          ? current.map((booking) => booking.id === savedBooking.id ? savedBooking : booking)
          : [...current, savedBooking]
      ));
      setSelectedBooking(savedBooking);
      setForm(bookingToForm(savedBooking));
      setSaveMode(storeBookingSaveMode('edit'));
      if (savedBooking.status === 'cancelled') {
        setNotice(isEditing
          ? t('Cancelled booking updated.')
          : t('Cancelled booking saved and shown in the cancelled bookings timeline.'));
      } else {
        setNotice(t(isEditing ? 'Booking updated.' : 'Booking saved.'));
      }
    } catch (requestError) {
      showError(t('Could not save booking: {error}', { error: requestError.message }));
    } finally {
      setBusy(false);
    }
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
    const isEditing = saveMode === 'edit' && !!selectedBooking;
    const ignoredBookingId = isEditing ? selectedBooking?.id : null;
    const preventOverlap = availabilitySettings?.[baseMode.id] ?? true;
    if (preventOverlap && hasAvailabilityConflict(payload, bookings, ignoredBookingId)) {
      showError(t(mode.unavailableMessage));
      return;
    }

    if (isEditing) {
      const changes = bookingChanges(form, selectedBooking);
      if (changes.length === 0) {
        setNotice(t('No changes to save.'));
        return;
      }
      setConfirmUpdate({ payload, changes });
      return;
    }

    await performSave(payload, false);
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
      setSelectedBooking((current) => {
        if (current?.id === booking.id) {
          setSaveMode(storeBookingSaveMode('create'));
          return null;
        }
        return current;
      });
      setNotice(t('Booking deleted.'));
    } catch (requestError) {
      showError(t('Could not delete booking: {error}', { error: requestError.message }));
    }
  }

  function applySelectedBooking(booking) {
    setSelectedBooking(booking);
    setForm(bookingToForm(booking));
    setSaveMode(storeBookingSaveMode('edit'));
    showError('');
    setNotice('');
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(booking.startDate ?? '');
    if (m) {
      const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
      bookableTimelineRef.current?.moveToDate(date);
      cancelledTimelineRef.current?.moveToDate(date);
    }
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleSelect(booking) {
    if (!booking) return;
    if (isFormDirty() && selectedBooking?.id !== booking.id) {
      setConfirmLoadBooking(booking);
      return;
    }
    applySelectedBooking(booking);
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

  const handleDateNavigationRef = useRef(handleDateNavigation);
  handleDateNavigationRef.current = handleDateNavigation;
  const lastArrowNavRef = useRef({ key: null, time: 0 });

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      const now = Date.now();
      const last = lastArrowNavRef.current;
      const isDouble = last.key === event.key && (now - last.time) < 350;
      lastArrowNavRef.current = isDouble ? { key: null, time: 0 } : { key: event.key, time: now };
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      handleDateNavigationRef.current(direction * (isDouble ? 60 : 30));
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  function handleDuplicate() {
    if (!selectedBooking) return;
    setSelectedBooking(null);
    setSaveMode(storeBookingSaveMode('create'));
    showError('');
    setNotice(t('Duplicating booking. Review and save as a new booking.'));
    bookableTimelineRef.current?.clearSelection();
    cancelledTimelineRef.current?.clearSelection();
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    });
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
      ? agencies.map((a) => ({ id: a.id, text: a.name, emoji: AGENCY_EMOJIS[a.id] || '', active: a.active !== false, displayOrder: a.displayOrder ?? null }))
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
        return { id: b.id, booking: b, date: new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12), name: String(b.name ?? '') };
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

      <PageHelp pageId="bookings" />

      <section className="panel" aria-label={t('Booking details')}>
        <div className="panel-heading">
          <div />
          <div className="booking-form-heading-actions">
            <div className="booking-form-toggle-actions">
              {canManageBookings && selectedBooking ? (
                <button
                  type="button"
                  className="button button-muted icon-toggle"
                  onClick={handleDuplicate}
                  title={t('Duplicate as new booking')}
                >
                  <span aria-hidden="true">⎘ </span>
                  <span>{t('Duplicate')}</span>
                </button>
              ) : null}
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
            </div>
          </div>
        </div>

        <div ref={feedbackRef} aria-live="polite">
          {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          {notice && <p className="feedback feedback-success" role="status">{notice}</p>}
        </div>

        {canManageBookings && (
          <div className="booking-top-actions" aria-label={t('Booking actions')}>
            <div className="booking-top-actions-left">
              <span className={`booking-edit-badge ${(saveMode === 'edit' && selectedBooking) ? 'is-editing' : 'is-new'}`} role="status">
                {(saveMode === 'edit' && selectedBooking)
                  ? t('Editing: {name}', { name: selectedBooking?.name || t('selected booking') })
                  : t('New booking')}
              </span>
            </div>
            <div className="form-actions" style={{ marginTop: 0 }}>
              <button className="button button-primary" type="submit" form="booking-form-main" disabled={busy || nightsBetween(form.startDate, form.endDate) <= 0}>
                <span aria-hidden="true">{busy ? '⏳ ' : '💾 '}</span>
                {busy ? t('Saving…') : t('SAVE')}
              </button>
              <button className="button button-muted" type="button" onClick={requestReset} disabled={busy}>
                <span aria-hidden="true">↺ </span>
                {t('RESET')}
              </button>
            </div>
          </div>
        )}

        <div className="booking-quick-summary" aria-label={t('Booking summary')}>
          <div className="booking-quick-summary-header">
            <span className="booking-quick-summary-title">{t('Current booking')}</span>
          </div>
          <div className="booking-quick-summary-group">
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Name')}</span>
              <span className="booking-quick-summary-value">{form.name || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('From')}</span>
              <span className="booking-quick-summary-value">{form.startDate ? form.startDate.split('-').reverse().join('/') : '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('To')}</span>
              <span className="booking-quick-summary-value">{form.endDate ? form.endDate.split('-').reverse().join('/') : '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Nights')}</span>
              <span className="booking-quick-summary-value">{nightsBetween(form.startDate, form.endDate) || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t(mode.resourceLabel)}</span>
              <span className="booking-quick-summary-value">{mode.resources.find((r) => r.id === form.roomId)?.text || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Status')}</span>
              <span className={`status-badge ${['confirmed','completed','active'].includes(String(form.status||'').toLowerCase()) ? 'status-badge-success' : ['cancelled','no_show'].includes(String(form.status||'').toLowerCase()) ? 'status-badge-danger' : 'status-badge-warn'}`}>
                {t(mode.statuses.find((s) => s.id === form.status)?.text || form.status || '—')}
              </span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Guests')}</span>
              <span className="booking-quick-summary-value">
                {(() => {
                  if (form.numOfGuests === '' || form.numOfGuests == null) return '—';
                  const match = (mode.guestCounts || []).find((g) => String(g.value ?? g) === String(form.numOfGuests));
                  if (!match) return `${form.numOfGuests}P`;
                  return match.label || `${match.value ?? match}P`;
                })()}
              </span>
            </div>
          </div>
          <div className="booking-quick-summary-group">
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Agency')}</span>
              <span className="booking-quick-summary-value">{(() => { const a = mode.agencies.find((x) => x.id === form.agency); return a ? `${a.emoji ? a.emoji + ' ' : ''}${t(a.text)}` : (form.agency || '—'); })()}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Customer type')}</span>
              <span className="booking-quick-summary-value">{customerTypes.find((ct) => ct.id === form.customerTypeId)?.name || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Country')}</span>
              <span className="booking-quick-summary-value">{form.country || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Telephone')}</span>
              <span className="booking-quick-summary-value">{form.tel || '—'}</span>
            </div>
            <div className="booking-quick-summary-item">
              <span className="booking-quick-summary-label">{t('Email')}</span>
              <span className="booking-quick-summary-value">{form.email || '—'}</span>
            </div>
          </div>
        </div>

        <div id="booking-form" ref={formTopRef} hidden={!formVisible}>
          <BookingForm
            mode={mode}
            form={form}
            onChange={setForm}
            onSubmit={handleSubmit}
            onReset={requestReset}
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
                id="timeline-search"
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
        highlightRange={{ start: form.startDate, end: form.endDate }}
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
        highlightRange={{ start: form.startDate, end: form.endDate }}
      />

      <ConfirmDialog
        title={t('Confirm booking update')}
        message={confirmUpdate ? (
          <div>
            <p style={{ marginTop: 0 }}>{t('Review the changes before saving:')}</p>
            <ul className="booking-change-list">
              {confirmUpdate.changes.map((c) => (
                <li key={c.key}><strong>{c.label}:</strong> {c.from} {'→'} {c.to}</li>
              ))}
            </ul>
          </div>
        ) : null}
        confirmLabel={t('Update booking')}
        cancelLabel={t('Cancel')}
        tone="warning"
        onConfirm={async () => { const pending = confirmUpdate; setConfirmUpdate(null); if (pending) await performSave(pending.payload, true); }}
        onCancel={() => setConfirmUpdate(null)}
      />

      <ConfirmDialog
        title={t('Delete booking')}
        message={confirmDeleteBooking ? t('Delete booking for {name}?', { name: confirmDeleteBooking.name || '' }) + ' ' + t('This action cannot be undone.') : ''}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        onConfirm={confirmDeleteBookingAction}
        onCancel={() => setConfirmDeleteBooking(null)}
      />

      <ConfirmDialog
        title={t('Reset form')}
        message={confirmResetOpen ? t('Discard unsaved changes and reset the form?') : ''}
        confirmLabel={t('Reset')}
        cancelLabel={t('Cancel')}
        tone="warning"
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetForm();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmDialog
        title={t('Open booking')}
        message={confirmLoadBooking ? t('Discard unsaved changes and load booking for {name}?', { name: confirmLoadBooking.name || t('selected booking') }) : ''}
        confirmLabel={t('Open booking')}
        cancelLabel={t('Cancel')}
        tone="warning"
        onConfirm={() => {
          const booking = confirmLoadBooking;
          setConfirmLoadBooking(null);
          if (booking) applySelectedBooking(booking);
        }}
        onCancel={() => setConfirmLoadBooking(null)}
      />
    </main>
  );
}
