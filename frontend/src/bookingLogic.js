const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function isoToEuropeanDate(value) {
  if (!value) return '';
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return '';
  return `${day}/${month}/${year}`;
}

export function europeanToIsoDate(value) {
  if (!value) return '';
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return '';

  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return '';
  }

  return `${yearText}-${monthText}-${dayText}`;
}

export function nightsBetween(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const days = (end.getTime() - start.getTime()) / DAY_IN_MILLISECONDS;
  return Number.isInteger(days) ? days : 0;
}

export function addMonthsToIsoDate(value, months = 1) {
  if (!value) return '';
  const [yearText, monthText, dayText] = value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!year || !month || !day) return '';
  const totalMonths = (month - 1) + months;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12; // 0-based
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  const y = String(targetYear).padStart(4, '0');
  const m = String(targetMonth + 1).padStart(2, '0');
  const d = String(clampedDay).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function defaultDueDateForEndDate(endDate) {
  return addMonthsToIsoDate(endDate, 1);
}

export function mergePassThroughSuggestions(rows = [], suggestions = [], { fallbackRuleId = null, createId = () => '' } = {}) {
  const next = [...rows];
  const skippedManual = [];
  for (const suggestion of suggestions) {
    const name = suggestion.name || 'Pass-through';
    const ruleId = suggestion.sourceRuleId || fallbackRuleId;
    const row = {
      name,
      amount: Number(suggestion.amount ?? 0).toFixed(2),
      note: suggestion.note || 'auto (rule)',
      sourceRuleId: ruleId || null,
      category: suggestion.category || null,
    };
    // Prefer rule lineage (same sourceRuleId survives reloads and edits).
    let index = ruleId ? next.findIndex((item) => item.sourceRuleId === ruleId) : -1;
    // Legacy rows created by earlier auto-calc had no sourceRuleId but an "(auto)" / "(rule)" note.
    if (index < 0) {
      index = next.findIndex((item) => (item.name || '').toLowerCase() === name.toLowerCase()
        && !item.sourceRuleId && /\(auto\)|\(rule\)/i.test(item.note || ''));
    }
    if (index < 0 && next.some((item) => (item.name || '').toLowerCase() === name.toLowerCase())) {
      skippedManual.push(name);
      continue;
    }
    if (index >= 0) next[index] = { ...next[index], ...row };
    else next.push({ id: createId(), ...row });
  }
  return { rows: next, skippedManual };
}

// Balance excludes rental tax. Rental subtotal is shown separately (charge - climateFee).
export function estimateBalance(charge, received, commission) {
  return (Number(charge) || 0) - (Number(received) || 0) - (Number(commission) || 0);
}

export function estimateRentalSubTotal(charge, climateFee = 0) {
  return (Number(charge) || 0) - (Number(climateFee) || 0);
}

const BLOCKING_STATUSES = ['active', 'paid', 'closed'];

export function hasAvailabilityConflict(candidate, bookings, ignoredBookingId = null) {
  if (!BLOCKING_STATUSES.includes(candidate.status)) return false;
  const candidateStart = europeanToIsoDate(candidate.startDate);
  const candidateEnd = europeanToIsoDate(candidate.endDate);
  if (!candidateStart || !candidateEnd || candidateStart >= candidateEnd) return false;

  return bookings.some((booking) => {
    if (booking.id === ignoredBookingId) return false;
    if (booking.assetId !== candidate.assetId || !BLOCKING_STATUSES.includes(booking.status)) {
      return false;
    }

    const bookingStart = europeanToIsoDate(booking.startDate);
    const bookingEnd = europeanToIsoDate(booking.endDate);
    return bookingStart && bookingEnd && candidateStart < bookingEnd && bookingStart < candidateEnd;
  });
}

export function getUnavailableRoomIds({ startDate, endDate, bookings, assetIds, ignoredBookingId = null }) {
  if (!startDate || !endDate || startDate >= endDate) return new Set();
  const unavailable = new Set();
  for (const assetId of assetIds) {
    const conflict = bookings.some((booking) => {
      if (booking.id === ignoredBookingId) return false;
      if (booking.assetId !== assetId || !BLOCKING_STATUSES.includes(booking.status)) return false;
      const bookingStart = europeanToIsoDate(booking.startDate);
      const bookingEnd = europeanToIsoDate(booking.endDate);
      return bookingStart && bookingEnd && startDate < bookingEnd && bookingStart < endDate;
    });
    if (conflict) unavailable.add(assetId);
  }
  return unavailable;
}

export function bookingsForExpenseDate(bookings, { date, assetId = '', selectedBookingId = '' } = {}) {
  if (!date) return [];
  const matches = (bookings || []).filter((booking) => {
    if (assetId && booking.assetId !== assetId) return false;
    const start = europeanToIsoDate(booking.startDate);
    const end = europeanToIsoDate(booking.endDate);
    if (!start || !end) return false;
    return date >= start && date < end;
  });
  if (selectedBookingId && !matches.some((booking) => booking.id === selectedBookingId)) {
    const selected = (bookings || []).find((booking) => booking.id === selectedBookingId);
    if (selected) return [selected, ...matches];
  }
  return matches;
}

export function toBookingPayload(form) {
  return {
    name: form.name.trim(),
    numOfGuests: Number(form.numOfGuests),
    agency: form.agency,
    assetId: form.assetId,
    customerTypeId: (form.customerTypeId ?? '').trim() || null,
    country: form.country.trim(),
    startDate: isoToEuropeanDate(form.startDate),
    endDate: isoToEuropeanDate(form.endDate),
    grossTotal: form.grossTotal === '' ? null : Number(form.grossTotal),
    dueDate: form.dueDate ? isoToEuropeanDate(form.dueDate) : null,
    status: form.status,
    identification: form.identification.trim(),
    afm: form.afm.trim(),
    email: form.email.trim() || null,
    tel: form.tel.trim() || null,
    voucher: form.voucher.trim(),
    taxRefNumber: form.taxRefNumber.trim(),
    invoiceNumber: form.invoiceNumber.trim(),
    platformReservationId: (form.platformReservationId ?? '').trim(),
    extraInfo: form.extraInfo.trim(),
    payments: (form.payments || []).map((p) => ({ paymentDate: p.paymentDate ? isoToEuropeanDate(p.paymentDate) : null, amount: Number(p.amount || 0), method: p.method || null, note: p.note || null })),
    costs: (form.costs || []).map((c) => ({ costDate: c.costDate ? isoToEuropeanDate(c.costDate) : null, category: c.category || null, amount: Number(c.amount || 0), note: c.note || null })),
        passThroughs: (form.passThroughs || []).map((p) => ({ name: p.name || 'Pass-through', amount: Number(p.amount || 0), note: p.note || null, sourceRuleId: p.sourceRuleId || null, category: p.category || null })),
  };
}

export function bookingToForm(booking) {
  return {
    name: booking.name ?? '',
    numOfGuests: booking.numOfGuests == null ? '' : String(booking.numOfGuests),
    agency: booking.agency ?? '',
    assetId: booking.assetId ?? '',
    customerTypeId: booking.customerTypeId ?? '',
    country: booking.country ?? '',
    startDate: europeanToIsoDate(booking.startDate),
    endDate: europeanToIsoDate(booking.endDate),
    grossTotal: booking.grossTotal == null ? '' : String(booking.grossTotal),
    dueDate: europeanToIsoDate(booking.dueDate),
    status: booking.status ?? 'active',
    identification: booking.identification ?? '',
    afm: booking.afm ?? '',
    email: booking.email ?? '',
    tel: booking.tel ?? '',
    voucher: booking.voucher ?? '',
    taxRefNumber: booking.taxRefNumber ?? '',
    invoiceNumber: booking.invoiceNumber ?? '',
    platformReservationId: booking.platformReservationId ?? '',
    extraInfo: booking.extraInfo ?? '',
    payments: (booking.payments || []).map((p) => ({ id: p.id, paymentDate: europeanToIsoDate(p.paymentDate), amount: p.amount ?? '', method: p.method ?? '', note: p.note ?? '' })),
    costs: (booking.costs || []).map((c) => ({ id: c.id, costDate: europeanToIsoDate(c.costDate), category: c.category ?? '', amount: c.amount ?? '', note: c.note ?? '' })),
        passThroughs: (booking.passThroughs || []).map((p) => ({ id: p.id, name: p.name ?? '', amount: p.amount ?? '', note: p.note ?? '', sourceRuleId: p.sourceRuleId ?? '', category: p.category ?? '' })),
  };
}

export function toTimelineItem(booking, mode, { t = (v) => v, locale = 'en-GB', formatMoney } = {}) {
  const safeName = escapeHtml(booking.name ?? '');
  const guestCount = booking.numOfGuests ?? '';
  const nights = booking.numOfNights ?? '';
  const status = booking.status === 'cancelled' ? 'cancelled'
    : booking.status === 'paid' ? 'paid'
    : booking.status === 'closed' ? 'closed'
    : 'active';
  const className = `booking-status-${status}`;

  const money = (value) => {
    if (typeof formatMoney === 'function') return formatMoney(value, locale);
    const amount = Number(value) || 0;
    return amount.toFixed(2);
  };

  const statusText = t(booking.status ?? '');
  const assetName = booking.assetName ?? booking.assetId ?? '';
  const resourceLabel = mode?.resourceLabel || 'Resource';
  const lines = [
    `<div class="timeline-tooltip"><div class="timeline-tooltip-title">${safeName || '—'}</div>`,
    `<div><strong>${escapeHtml(t('Status'))}:</strong> ${escapeHtml(statusText)}</div>`,
    `<div><strong>${escapeHtml(t(resourceLabel))}:</strong> ${escapeHtml(assetName)}</div>`,
    `<div><strong>${escapeHtml(t('From'))}:</strong> ${escapeHtml(booking.startDate ?? '')} &nbsp; <strong>${escapeHtml(t('To'))}:</strong> ${escapeHtml(booking.endDate ?? '')} &nbsp; <strong>${escapeHtml(t('Nights'))}:</strong> ${escapeHtml(String(nights))}</div>`,
    `<div><strong>${escapeHtml(t('Guests'))}:</strong> ${escapeHtml(String(guestCount))} &nbsp; <strong>${escapeHtml(t('Agency'))}:</strong> ${escapeHtml(booking.agency ?? '')}</div>`,
  ];

  const contact = [];
  if (booking.tel) contact.push(`<strong>${escapeHtml(t('Telephone'))}:</strong> ${escapeHtml(booking.tel)}`);
  if (booking.email) contact.push(`<strong>${escapeHtml(t('Email'))}:</strong> ${escapeHtml(booking.email)}`);
  if (contact.length) lines.push(`<div>${contact.join(' &nbsp; ')}</div>`);

  const gross = booking.grossTotal ?? booking.charge;
  const received = booking.receivedTotal ?? booking.received;
  lines.push(`<div><strong>${escapeHtml(t('Total charged (€)'))}:</strong> ${escapeHtml(money(gross))} &nbsp; <strong>${escapeHtml(t('Received (€)'))}:</strong> ${escapeHtml(money(received))} &nbsp; <strong>${escapeHtml(t('Balance (€)'))}:</strong> ${escapeHtml(money(booking.balance))}</div>`);

  const notes = String(booking.extraInfo ?? '').trim();
  if (notes) {
    const short = notes.length > 120 ? `${notes.slice(0, 117)}...` : notes;
    lines.push(`<div><strong>${escapeHtml(t('Notes'))}:</strong> ${escapeHtml(short)}</div>`);
  }

  lines.push('</div>');

  return {
    id: booking.id,
    type: 'range',
    group: booking.assetId,
    start: localMidday(europeanToIsoDate(booking.startDate)),
    end: localMidday(europeanToIsoDate(booking.endDate)),
    content: `${mode.timelinePrefix}${nights} ${mode.timelineGuestLabel}${guestCount} ${safeName}`,
    title: lines.join(''),
    className,
    recordData: booking,
  };
}

export function formatDateForApi(value) {
  return isoToEuropeanDate(value);
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function localMidday(isoDate) {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}
