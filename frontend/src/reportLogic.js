import { isBookableStatus } from './bookingConfig.js';
import { europeanToIsoDate, isoToEuropeanDate } from './bookingLogic.js';

export function paymentStatusOf(booking) {
  const balance = Number(booking?.balance ?? 0);
  const received = Number(booking?.received ?? booking?.receivedTotal ?? 0);
  if (balance <= 0) return 'paid';
  if (received > 0) return 'partial';
  return 'unpaid';
}

export function selectBookingsForReport(bookings, mode, startDate, endDate, customerTypeId = '', agency = '', nameFilter = '', paymentStatus = '') {
  const start = normalizeIsoDate(startDate);
  const end = normalizeIsoDate(endDate);
  if (!start || !end || start > end) return [];

  const assetIds = new Set(mode.resources.map(({ id }) => id));
  return bookings
    .filter((booking) => {
      const arrival = europeanToIsoDate(booking.startDate);
      if (!arrival || !assetIds.has(booking.assetId) || arrival < start || arrival > end) return false;
      if (agency) {
        if (agency === '__none__') { if (booking.agency) return false; }
        else if (booking.agency !== agency) return false;
      }
      if (customerTypeId) {
        if (customerTypeId === '__none__') { if (booking.customerTypeId) return false; }
        else if (booking.customerTypeId !== customerTypeId) return false;
      }
      if (nameFilter) {
        const q = String(nameFilter).trim().toLowerCase();
        const haystack = [booking.name, booking.tel, booking.email].map((v) => String(v ?? '').toLowerCase());
        if (!haystack.some((v) => v.includes(q))) return false;
      }
      if (paymentStatus && paymentStatusOf(booking) !== paymentStatus) return false;
      return true;
    })
    .sort((left, right) => (
      europeanToIsoDate(left.startDate).localeCompare(europeanToIsoDate(right.startDate)) ||
      String(left.name ?? '').localeCompare(String(right.name ?? ''))
    ));
}

export function summarizeBookings(bookings, mode) {
  const bookableBookings = bookings.filter((booking) => isBookableStatus(booking.status));
  const cancelledBookings = bookings.filter((booking) => booking.status === 'cancelled');

  const resources = mode.resources.map(({ id, text }) => {
    const resourceBookings = bookableBookings.filter((booking) => booking.assetId === id);
    return {
      id,
      name: text,
      bookings: resourceBookings.length,
      guests: resourceBookings.reduce((total, booking) => total + (Number(booking.numOfGuests) || 0), 0),
      nights: resourceBookings.reduce((total, booking) => total + (Number(booking.numOfNights) || 0), 0),
      charge: sum(resourceBookings, 'charge', 'grossTotal'),
      received: sum(resourceBookings, 'received', 'receivedTotal'),
      grossTotal: sum(resourceBookings, 'grossTotal', 'charge'),
      receivedTotal: sum(resourceBookings, 'receivedTotal', 'received'),
      commission: sum(resourceBookings, 'commission', 'costsTotal'),
      climateFee: sum(resourceBookings, 'climateFee', 'passThroughTotal'),
      rentalSubTotal: reportedSubTotal(resourceBookings),
      balance: sum(resourceBookings, 'balance'),
    };
  });

  return {
    totalBookings: bookings.length,
    activeBookings: bookableBookings.length,
    cancelledBookings: cancelledBookings.length,
    guests: bookableBookings.reduce((total, booking) => total + (Number(booking.numOfGuests) || 0), 0),
    nights: bookableBookings.reduce((total, booking) => total + (Number(booking.numOfNights) || 0), 0),
    charge: sum(bookableBookings, 'charge', 'grossTotal'),
    received: sum(bookableBookings, 'received', 'receivedTotal'),
    grossTotal: sum(bookableBookings, 'grossTotal', 'charge'),
    receivedTotal: sum(bookableBookings, 'receivedTotal', 'received'),
    commission: sum(bookableBookings, 'commission', 'costsTotal'),
    climateFee: sum(bookableBookings, 'climateFee', 'passThroughTotal'),
    rentalSubTotal: reportedSubTotal(bookableBookings),
    balance: sum(bookableBookings, 'balance'),
    resources,
    customerTypes: summarizeByCustomerType(bookableBookings),
  };
}

function reportedSubTotal(bookings) {
  if (bookings.every((booking) => booking.rentalSubTotal != null)) {
    return sum(bookings, 'rentalSubTotal');
  }
  return sum(bookings, 'charge', 'grossTotal') - sum(bookings, 'climateFee', 'passThroughTotal');
}

function summarizeByCustomerType(bookings) {
  const groups = new Map();
  for (const booking of bookings) {
    const id = booking.customerTypeId || '__none__';
    const name = booking.customerTypeName || (booking.customerTypeId ? booking.customerTypeId : '');
    const existing = groups.get(id) || {
      id, name, bookings: 0, guests: 0, nights: 0, charge: 0, received: 0, grossTotal: 0, receivedTotal: 0, commission: 0, climateFee: 0, rentalSubTotal: 0, balance: 0,
    };
    existing.bookings += 1;
    existing.guests += Number(booking.numOfGuests) || 0;
    existing.nights += Number(booking.numOfNights) || 0;
    existing.charge += firstNumber(booking, 'charge', 'grossTotal');
    existing.received += firstNumber(booking, 'received', 'receivedTotal');
    existing.grossTotal += firstNumber(booking, 'grossTotal', 'charge');
    existing.receivedTotal += firstNumber(booking, 'receivedTotal', 'received');
    existing.commission += firstNumber(booking, 'commission', 'costsTotal');
    existing.climateFee += firstNumber(booking, 'climateFee', 'passThroughTotal');
    existing.rentalSubTotal += booking.rentalSubTotal != null ? (Number(booking.rentalSubTotal) || 0) : (firstNumber(booking, 'charge', 'grossTotal') - firstNumber(booking, 'climateFee', 'passThroughTotal'));
    existing.balance += Number(booking.balance) || 0;
    if (!existing.name && name) existing.name = name;
    groups.set(id, existing);
  }
  return Array.from(groups.values()).sort((left, right) => {
    if (left.id === '__none__') return 1;
    if (right.id === '__none__') return -1;
    return String(left.name || '').localeCompare(String(right.name || ''));
  });
}

function firstNumber(booking, ...fields) {
  for (const field of fields) {
    const value = booking?.[field];
    if (value != null && value !== '') {
      const amount = Number(value);
      if (Number.isFinite(amount)) return amount;
    }
  }
  return 0;
}

function sum(bookings, ...fields) {
  return bookings.reduce((total, booking) => total + firstNumber(booking, ...fields), 0);
}

function normalizeIsoDate(value) {
  const europeanDate = isoToEuropeanDate(value);
  return europeanToIsoDate(europeanDate) === value ? value : '';
}

export const CASH_FORECAST_HORIZONS = ['1w', '2w', '3w', '1m', '2m', '3m', '6m', 'all', 'custom'];

export function buildCashForecast(bookings, { today = new Date(), horizon = '1m', from = '', to = '', assetType = '' } = {}) {
  const todayIso = toIsoLocal(today);
  const window = resolveForecastWindow(todayIso, horizon, from, to);

  const rows = (bookings || [])
    .filter((booking) => isBookableStatus(booking.status))
    .filter((booking) => !assetType || booking.assetType === assetType)
    .map((booking) => {
      const gross = firstNumber(booking, 'grossTotal', 'charge');
      const received = firstNumber(booking, 'receivedTotal', 'received');
      const balance = Number.isFinite(Number(booking?.balance)) ? Number(booking.balance) : (gross - received);
      const dueIso = europeanToIsoDate(booking.dueDate);
      const startIso = europeanToIsoDate(booking.startDate);
      const expectedDate = dueIso || startIso || '';
      const dateSource = dueIso ? 'dueDate' : (startIso ? 'arrival' : 'missing');
      return {
        id: booking.id,
        name: booking.name || '',
        assetName: booking.assetName || '',
        assetType: booking.assetType || '',
        status: booking.status || '',
        startDate: startIso,
        dueDate: dueIso,
        expectedDate,
        dateSource,
        gross,
        received,
        balance,
      };
    })
    .filter((row) => row.balance > 0.00001)
    .filter((row) => row.expectedDate)
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate) || String(a.name).localeCompare(String(b.name)));

  const overdueRows = rows.filter((row) => row.expectedDate < todayIso);
  const inWindowRows = rows.filter((row) => isInForecastWindow(row.expectedDate, window));
  const upcomingRows = rows.filter((row) => row.expectedDate >= todayIso);

  return {
    todayIso,
    window,
    rows: inWindowRows,
    overdueRows,
    upcomingRows,
    totals: summarizeForecastRows(inWindowRows),
    overdueTotals: summarizeForecastRows(overdueRows),
    upcomingTotals: summarizeForecastRows(upcomingRows),
    horizonTotals: CASH_FORECAST_HORIZONS
      .filter((id) => !['custom'].includes(id))
      .map((id) => {
        const w = resolveForecastWindow(todayIso, id, '', '');
        const hr = rows.filter((row) => isInForecastWindow(row.expectedDate, w));
        return { id, ...w, ...summarizeForecastRows(hr) };
      }),
  };
}

function summarizeForecastRows(rows) {
  return {
    count: rows.length,
    gross: rows.reduce((sum, row) => sum + row.gross, 0),
    received: rows.reduce((sum, row) => sum + row.received, 0),
    balance: rows.reduce((sum, row) => sum + row.balance, 0),
  };
}

function isInForecastWindow(expectedDate, window) {
  if (!expectedDate) return false;
  if (window.from && expectedDate < window.from) return false;
  if (window.to && expectedDate > window.to) return false;
  return true;
}

function resolveForecastWindow(todayIso, horizon, from, to) {
  if (horizon === 'custom') {
    const f = normalizeIsoDate(from) || todayIso;
    const t = normalizeIsoDate(to) || normalizeIsoDate(from) || f;
    return { from: f <= t ? f : t, to: f <= t ? t : f, label: 'custom' };
  }
  if (horizon === 'all') return { from: todayIso, to: '', label: 'all' };
  const start = new Date(`${todayIso}T00:00:00`);
  const end = new Date(start);
  switch (horizon) {
    case '1w': end.setDate(end.getDate() + 7); break;
    case '2w': end.setDate(end.getDate() + 14); break;
    case '3w': end.setDate(end.getDate() + 21); break;
    case '1m': end.setMonth(end.getMonth() + 1); break;
    case '2m': end.setMonth(end.getMonth() + 2); break;
    case '3m': end.setMonth(end.getMonth() + 3); break;
    case '6m': end.setMonth(end.getMonth() + 6); break;
    default: end.setMonth(end.getMonth() + 1); break;
  }
  return { from: todayIso, to: toIsoLocal(end), label: horizon };
}

function toIsoLocal(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
