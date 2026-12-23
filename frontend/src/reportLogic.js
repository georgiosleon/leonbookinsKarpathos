import { isBookableStatus } from './bookingConfig.js';
import { europeanToIsoDate, isoToEuropeanDate } from './bookingLogic.js';

export function paymentStatusOf(booking) {
  const balance = Number(booking?.balance ?? 0);
  const received = Number(booking?.received ?? 0);
  if (balance <= 0) return 'paid';
  if (received > 0) return 'partial';
  return 'unpaid';
}

export function selectBookingsForReport(bookings, mode, startDate, endDate, customerTypeId = '', agency = '', nameFilter = '', paymentStatus = '') {
  const start = normalizeIsoDate(startDate);
  const end = normalizeIsoDate(endDate);
  if (!start || !end || start > end) return [];

  const roomIds = new Set(mode.resources.map(({ id }) => id));
  return bookings
    .filter((booking) => {
      const arrival = europeanToIsoDate(booking.startDate);
      if (!arrival || !roomIds.has(booking.roomId) || arrival < start || arrival > end) return false;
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
    const resourceBookings = bookableBookings.filter((booking) => booking.roomId === id);
    return {
      id,
      name: text,
      bookings: resourceBookings.length,
      guests: resourceBookings.reduce((total, booking) => total + (Number(booking.numOfGuests) || 0), 0),
      nights: resourceBookings.reduce((total, booking) => total + (Number(booking.numOfNights) || 0), 0),
      charge: sum(resourceBookings, 'charge'),
      received: sum(resourceBookings, 'received'),
      commission: sum(resourceBookings, 'commission'),
      climateFee: sum(resourceBookings, 'climateFee'),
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
    charge: sum(bookableBookings, 'charge'),
    received: sum(bookableBookings, 'received'),
    commission: sum(bookableBookings, 'commission'),
    climateFee: sum(bookableBookings, 'climateFee'),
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
  return sum(bookings, 'charge') - sum(bookings, 'climateFee');
}

function summarizeByCustomerType(bookings) {
  const groups = new Map();
  for (const booking of bookings) {
    const id = booking.customerTypeId || '__none__';
    const name = booking.customerTypeName || (booking.customerTypeId ? booking.customerTypeId : '');
    const existing = groups.get(id) || {
      id, name, bookings: 0, guests: 0, nights: 0, charge: 0, received: 0, commission: 0, climateFee: 0, rentalSubTotal: 0, balance: 0,
    };
    existing.bookings += 1;
    existing.guests += Number(booking.numOfGuests) || 0;
    existing.nights += Number(booking.numOfNights) || 0;
    existing.charge += Number(booking.charge) || 0;
    existing.received += Number(booking.received) || 0;
    existing.commission += Number(booking.commission) || 0;
    existing.climateFee += Number(booking.climateFee) || 0;
    existing.rentalSubTotal += booking.rentalSubTotal != null ? (Number(booking.rentalSubTotal) || 0) : ((Number(booking.charge) || 0) - (Number(booking.climateFee) || 0));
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

function sum(bookings, field) {
  return bookings.reduce((total, booking) => total + (Number(booking[field]) || 0), 0);
}

function normalizeIsoDate(value) {
  const europeanDate = isoToEuropeanDate(value);
  return europeanToIsoDate(europeanDate) === value ? value : '';
}
