import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultBookingSaveMode,
  getInitialBookingSaveMode,
  resolveBookingSaveMode,
  storeBookingSaveMode,
} from '../src/appConfig.js';
import {
  bookingsForTimeline,
  buildBookingConfig,
  getBookingMode,
  resourcesForMode,
  shouldStackTimeline,
} from '../src/bookingConfig.js';
import {
  addMonthsToIsoDate,
  bookingToForm,
  bookingsForExpenseDate,
  defaultDueDateForEndDate,
  estimateBalance,
  europeanToIsoDate,
  getUnavailableRoomIds,
  hasAvailabilityConflict,
  isoToEuropeanDate,
  mergePassThroughSuggestions,
  nightsBetween,
  toBookingPayload,
  toTimelineItem,
} from '../src/bookingLogic.js';
import {
  selectBookingsForReport,
  summarizeBookings,
} from '../src/reportLogic.js';
import { bookingPdfUrl } from '../src/bookingApi.js';
const managedResources = [
  { id: 'APT2', type: 'rooms', name: 'APT 2', active: true },
];
const options = {
  assetTypes: [{ id: 'rooms', label: 'Room', emoji: '🏠', preventOverlap: true, housekeeping: true, statutoryReports: true, attributeFields: [] }],
  assets: managedResources,
  statuses: [{ id: 'active', label: 'Active', emoji: '🔵' }, { id: 'paid', label: 'Paid', emoji: '✅' }, { id: 'closed', label: 'Closed', emoji: '⚫' }, { id: 'cancelled', label: 'Cancelled', emoji: '🔴' }],
  agencies: [{ id: 'direct', label: 'Direct', emoji: '🌐', active: true }],
  customerTypes: [],
  guestCounts: [{ id: '1', value: 1, label: '1P' }, { id: '2', value: 2, label: '2P' }],
  paymentMethods: [{ id: 'Cash', label: 'Cash' }],
  costCategories: [{ id: 'CLEANING', label: 'Cleaning' }],
  passThroughNames: [{ id: 'Climate fee', label: 'Climate fee' }],
  expenseCategories: [{ id: 'CLEANING', label: 'Cleaning' }],
  housekeepingStatuses: [{ id: 'CLEAN', label: 'Clean' }, { id: 'DIRTY', label: 'Dirty' }],
  countries: [],
  statutoryReports: {},
};
const config = buildBookingConfig(options);
const roomMode = getBookingMode('rooms', ['rooms'], config);

const shuffledResources = [
  { id: 'TSI', type: 'rooms', name: 'TSI', displayOrder: 16 },
  { id: 'APT5', type: 'rooms', name: 'APT 5', displayOrder: 2 },
  { id: 'NEW1', type: 'rooms', name: 'New room', displayOrder: null },
  { id: 'MER', type: 'rooms', name: 'MERTONAS', displayOrder: 11 },
  { id: 'STU10', type: 'rooms', name: 'STU 10', displayOrder: 7 },
  { id: 'MYR3', type: 'rooms', name: 'MYR3', displayOrder: 14 },
  { id: 'APT2', type: 'rooms', name: 'APT 2', displayOrder: 1 },
  { id: 'STU7', type: 'rooms', name: 'STU 7', displayOrder: 4 },
  { id: 'POT', type: 'rooms', name: 'POTIDEION', displayOrder: 10 },
  { id: 'MYR1', type: 'rooms', name: 'MYR1', displayOrder: 12 },
  { id: 'STU12', type: 'rooms', name: 'STU 12', displayOrder: 9 },
  { id: 'APT6', type: 'rooms', name: 'APT 6', displayOrder: 3 },
  { id: 'STU8', type: 'rooms', name: 'STU 8', displayOrder: 5 },
  { id: 'MYR4', type: 'rooms', name: 'MYR4', displayOrder: 15 },
  { id: 'STU9', type: 'rooms', name: 'STU 9', displayOrder: 6 },
  { id: 'STU11', type: 'rooms', name: 'STU 11', displayOrder: 8 },
  { id: 'MYR2', type: 'rooms', name: 'MYR2', displayOrder: 13 },
];

const expectedRoomOrder = [
  'APT2', 'APT5', 'APT6',
  'STU7', 'STU8', 'STU9', 'STU10', 'STU11', 'STU12',
  'POT', 'MER', 'MYR1', 'MYR2', 'MYR3', 'MYR4', 'TSI',
];

test('orders rooms by displayOrder for the dropdown and timelines', () => {
  const rooms = resourcesForMode(shuffledResources, 'rooms');
  assert.deepEqual(rooms.map(({ id }) => id), [...expectedRoomOrder, 'NEW1']);
});

test('falls back to name when displayOrder is missing', () => {
  const rooms = resourcesForMode([
    { id: 'b', type: 'rooms', name: 'Beta', displayOrder: null },
    { id: 'a', type: 'rooms', name: 'Alpha', displayOrder: null },
    { id: 'c', type: 'rooms', name: 'Gamma', displayOrder: 1 },
  ], 'rooms');
  assert.deepEqual(rooms.map(({ text }) => text), ['Gamma', 'Alpha', 'Beta']);
});

test('converts and validates the API date format', () => {
  assert.equal(isoToEuropeanDate('2026-03-08'), '08/03/2026');
  assert.equal(europeanToIsoDate('08/03/2026'), '2026-03-08');
  assert.equal(europeanToIsoDate('31/02/2026'), '');
  assert.equal(europeanToIsoDate('8/3/2026'), '');
});

test('defaults balance due date to end date plus one month', () => {
  assert.equal(defaultDueDateForEndDate('2026-03-08'), '2026-04-08');
  assert.equal(defaultDueDateForEndDate('2026-12-15'), '2027-01-15');
  assert.equal(addMonthsToIsoDate('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsToIsoDate('2024-01-31', 1), '2024-02-29');
  assert.equal(defaultDueDateForEndDate(''), '');
});

test('filters bookings for expense date and property', () => {
  const bookings = [
    { id: 'b1', assetId: 'APT1', name: 'Alice', startDate: '10/05/2026', endDate: '13/05/2026' },
    { id: 'b2', assetId: 'APT2', name: 'Bob', startDate: '10/05/2026', endDate: '13/05/2026' },
    { id: 'b3', assetId: 'APT1', name: 'Charlie', startDate: '13/05/2026', endDate: '15/05/2026' },
  ];

  assert.deepEqual(bookingsForExpenseDate(bookings, { date: '2026-05-10', assetId: 'APT1' }).map((b) => b.id), ['b1']);
  assert.deepEqual(bookingsForExpenseDate(bookings, { date: '2026-05-12', assetId: '' }).map((b) => b.id), ['b1', 'b2']);
  // end date is exclusive
  assert.deepEqual(bookingsForExpenseDate(bookings, { date: '2026-05-13', assetId: 'APT1' }).map((b) => b.id), ['b3']);
  assert.deepEqual(bookingsForExpenseDate(bookings, { date: '2026-05-09', assetId: 'APT1' }).map((b) => b.id), []);
  // keeps selected booking even if outside filters
  assert.deepEqual(bookingsForExpenseDate(bookings, { date: '2026-05-10', assetId: 'APT1', selectedBookingId: 'b2' }).map((b) => b.id), ['b2', 'b1']);
});

test('calculates nights and balance estimates', () => {
  assert.equal(nightsBetween('2026-03-08', '2026-03-11'), 3);
  assert.equal(nightsBetween('2026-03-11', '2026-03-08'), -3);
  assert.equal(estimateBalance('100.50', '20', '5.25'), 75.25); // climate fee is excluded from the balance
});

test('availability conflicts only for overlapping bookable bookings in the same resource', () => {
  const existing = [{
    assetId: 'APT2',
    startDate: '10/07/2026',
    endDate: '13/07/2026',
    status: 'active',
  }];
  const candidate = {
    assetId: 'APT2',
    startDate: '12/07/2026',
    endDate: '14/07/2026',
    status: 'paid',
  };

  assert.equal(hasAvailabilityConflict(candidate, existing), true);
  assert.equal(hasAvailabilityConflict({ ...candidate, startDate: '13/07/2026' }, existing), false);
  assert.equal(hasAvailabilityConflict({ ...candidate, assetId: 'APT5' }, existing), false);
  assert.equal(hasAvailabilityConflict({ ...candidate, status: 'cancelled' }, existing), false);
  assert.equal(hasAvailabilityConflict(candidate, [{ ...existing[0], id: 'existing' }], 'existing'), false);
});

test('maps API records to form fields and back to a backend-authoritative create payload', () => {
  const booking = {
    id: 'existing-id',
    name: 'Alex',
    numOfGuests: 2,
    agency: 'walkin',
    assetId: 'APT2',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    numOfNights: 3,
    grossTotal: 100,
    receivedTotal: 20,
    balance: 75,
    platformReservationId: 'PLAT-123',
    status: 'active',
    payments: [{ id: 'p1', paymentDate: '08/03/2026', amount: 20, method: 'Cash', note: '' }],
    costs: [],
    passThroughs: [],
  };
  const form = bookingToForm(booking);
  assert.equal(form.startDate, '2026-03-08');
  assert.equal(form.numOfGuests, '2');
  assert.equal(form.grossTotal, '100');

  const payload = toBookingPayload(form);
  assert.equal(payload.startDate, '08/03/2026');
  assert.equal(payload.endDate, '11/03/2026');
  assert.equal(payload.platformReservationId, 'PLAT-123');
  assert.equal(Object.hasOwn(payload, 'numOfNights'), false);
  assert.equal(Object.hasOwn(payload, 'balance'), false);
  assert.equal(Object.hasOwn(payload, 'climateFee'), false);
  assert.equal(Object.hasOwn(payload, 'id'), false);
});

test('creates safe timeline labels and maps managed resources to a mode', () => {
  const item = toTimelineItem({
    id: 'booking-1',
    assetId: 'APT2',
    name: '<img src=x>',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    numOfNights: 3,
    numOfGuests: 2,
    status: 'active',
  }, roomMode);

  assert.match(item.content, /&lt;img src=x&gt;/);
  assert.equal(item.group, 'APT2');
  assert.deepEqual(roomMode.resources, [{ id: 'APT2', text: 'APT 2', color: '#A7A9AC', active: true, displayOrder: null, housekeepingStatus: 'CLEAN' }]);
});

test('builds a hover tooltip with key booking details and escaped values', () => {
  const item = toTimelineItem({
    id: 'booking-2',
    assetId: 'APT2',
    assetName: 'APT 2',
    name: '<b>Maria</b>',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    numOfNights: 3,
    numOfGuests: 2,
    status: 'cancelled',
    agency: 'abnb',
    tel: '+30 123',
    email: 'maria@example.com',
    grossTotal: 300,
    receivedTotal: 100,
    balance: 200,
    extraInfo: 'Late check-in <script>',
  }, roomMode, { t: (v) => v, locale: 'en-GB', formatMoney: (v) => `€${Number(v || 0).toFixed(2)}` });

  assert.match(item.title, /Maria/);
  assert.match(item.title, /&lt;b&gt;Maria&lt;\/b&gt;/);
  assert.match(item.title, /cancelled/);
  assert.match(item.title, /APT 2/);
  assert.match(item.title, /08\/03\/2026/);
  assert.match(item.title, /11\/03\/2026/);
  assert.match(item.title, /abnb/);
  assert.match(item.title, /\+30 123/);
  assert.match(item.title, /maria@example.com/);
  assert.match(item.title, /€300.00/);
  assert.match(item.title, /Late check-in &lt;script&gt;/);
  assert.doesNotMatch(item.title, /<script>/);
});

test('separates cancelled records from active and paid timeline bookings', () => {
  const bookings = [
    { id: 'active', status: 'active' },
    { id: 'paid', status: 'paid' },
    { id: 'cancelled', status: 'cancelled' },
  ];

  assert.deepEqual(
    bookingsForTimeline(bookings, 'bookable').map(({ id }) => id),
    ['active', 'paid'],
  );
  assert.deepEqual(
    bookingsForTimeline(bookings, 'cancelled').map(({ id }) => id),
    ['cancelled'],
  );
  assert.throws(() => bookingsForTimeline(bookings, 'unknown'), /Unknown timeline type/);
});

test('keeps same-guest cancelled bookings as separate stacked timeline items', () => {
  const bookings = [
    {
      id: 'cancelled-1',
      name: 'Alex',
      assetId: 'APT2',
      startDate: '08/03/2026',
      endDate: '11/03/2026',
      status: 'cancelled',
    },
    {
      id: 'cancelled-2',
      name: 'Alex',
      assetId: 'APT2',
      startDate: '08/03/2026',
      endDate: '11/03/2026',
      status: 'cancelled',
    },
  ];

  const cancelledBookings = bookingsForTimeline(bookings, 'cancelled');
  const timelineItems = cancelledBookings.map((booking) => toTimelineItem(booking, roomMode));

  assert.deepEqual(cancelledBookings.map(({ id }) => id), ['cancelled-1', 'cancelled-2']);
  assert.deepEqual(timelineItems.map(({ id }) => id), ['cancelled-1', 'cancelled-2']);
  assert.equal(shouldStackTimeline('cancelled'), true);
  assert.equal(shouldStackTimeline('bookable'), false);
});

test('marks cancelled timeline items for their separate visual treatment', () => {
  const item = toTimelineItem({
    id: 'cancelled-1',
    assetId: 'APT2',
    name: 'Alex',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    status: 'cancelled',
    agency: 'walkin',
  }, roomMode);

  assert.equal(item.className, 'booking-status-cancelled');
});

test('uses create-only by default and validates the global frontend save mode', () => {
  assert.equal(defaultBookingSaveMode, 'create');
  assert.equal(resolveBookingSaveMode(undefined), 'create');
  assert.equal(resolveBookingSaveMode('create'), 'create');
  assert.equal(resolveBookingSaveMode('edit'), 'edit');
  assert.throws(() => resolveBookingSaveMode('replace'), /Use "create" or "edit"/);
});

test('stores the UI save-mode choice for the current browser session', () => {
  const previousWindow = globalThis.window;
  const values = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };

  try {
    assert.equal(getInitialBookingSaveMode(), 'create');
    assert.equal(storeBookingSaveMode('edit'), 'edit');
    assert.equal(getInitialBookingSaveMode(), 'edit');
    assert.equal(storeBookingSaveMode('create'), 'create');
    assert.equal(getInitialBookingSaveMode(), 'create');
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});

test('falls back safely when browser storage is unavailable', () => {
  const previousWindow = globalThis.window;
  const blockedStorage = {
    getItem: () => { throw new Error('storage blocked'); },
    setItem: () => { throw new Error('storage blocked'); },
  };
  globalThis.window = {
    sessionStorage: blockedStorage,
    localStorage: blockedStorage,
    matchMedia: () => ({ matches: false }),
  };

  try {
    assert.equal(getInitialBookingSaveMode(), 'create');
    assert.equal(storeBookingSaveMode('edit'), 'edit');
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});

test('ignores stale values left in browser storage by older versions', () => {
  const previousWindow = globalThis.window;
  globalThis.window = {
    sessionStorage: { getItem: () => 'replace', setItem: () => {} },
    localStorage: { getItem: () => 'blue', setItem: () => {} },
    matchMedia: () => ({ matches: false }),
  };

  try {
    assert.equal(getInitialBookingSaveMode(), 'create');
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});

test('filters report records by selected mode and inclusive arrival-date range', () => {
  const bookings = [
    { id: 'inside', assetId: 'APT2', startDate: '10/07/2026', status: 'active' },
    { id: 'before', assetId: 'APT2', startDate: '30/06/2026', status: 'active' },
    { id: 'other-mode', assetId: 'CAR1', startDate: '10/07/2026', status: 'active' },
    { id: 'cancelled', assetId: 'APT2', startDate: '10/07/2026', status: 'cancelled' },
  ];

  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-01', '2026-07-31')
      .map(({ id }) => id),
    ['inside', 'cancelled'],
  );
  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-31', '2026-07-01'),
    [],
  );
  const otherMode = { id: 'other', resources: [{ id: 'CAR1', text: 'CAR 1' }] };
  assert.deepEqual(
    selectBookingsForReport(bookings, otherMode, '2026-07-01', '2026-07-31')
      .map(({ id }) => id),
    ['other-mode'],
  );
});

test('filters report records by name, phone, or email (case-insensitive contains)', () => {
  const bookings = [
    { id: 'by-name', assetId: 'APT2', startDate: '10/07/2026', status: 'active', name: 'Maria K', tel: '2100000000', email: 'maria@example.com' },
    { id: 'by-phone', assetId: 'APT2', startDate: '11/07/2026', status: 'active', name: 'Other', tel: '+30 6977 123456', email: 'x@example.com' },
    { id: 'by-email', assetId: 'APT2', startDate: '12/07/2026', status: 'active', name: 'Other', tel: '', email: 'guest@TEST.com' },
    { id: 'no-match', assetId: 'APT2', startDate: '13/07/2026', status: 'active', name: 'Nobody', tel: '111', email: 'n@n.com' },
  ];

  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-01', '2026-07-31', '', '', 'maria').map(({ id }) => id),
    ['by-name'],
  );
  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-01', '2026-07-31', '', '', '6977').map(({ id }) => id),
    ['by-phone'],
  );
  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-01', '2026-07-31', '', '', 'guest@test').map(({ id }) => id),
    ['by-email'],
  );
  assert.deepEqual(
    selectBookingsForReport(bookings, roomMode, '2026-07-01', '2026-07-31', '', '', '   ').map(({ id }) => id),
    ['by-name', 'by-phone', 'by-email', 'no-match'],
  );
});

test('summarizes active financials by resource and counts cancellations separately', () => {
  const summary = summarizeBookings([
    {
      id: 'active',
      assetId: 'APT2',
      status: 'active',
      numOfGuests: 2,
      numOfNights: 3,
      grossTotal: 300,
      receivedTotal: 100,
      balance: 150,
    },
    {
      id: 'paid',
      assetId: 'APT2',
      status: 'paid',
      numOfGuests: 1,
      numOfNights: 1,
      grossTotal: 100,
      receivedTotal: 100,
      balance: 0,
    },
    {
      id: 'cancelled',
      assetId: 'APT2',
      status: 'cancelled',
      numOfGuests: 4,
      numOfNights: 5,
      grossTotal: 500,
      receivedTotal: 250,
      balance: 250,
    },
  ], roomMode);

  assert.equal(summary.totalBookings, 3);
  assert.equal(summary.activeBookings, 2);
  assert.equal(summary.cancelledBookings, 1);
  assert.equal(summary.guests, 3);
  assert.equal(summary.nights, 4);
  assert.equal(summary.grossTotal, 400);
  assert.equal(summary.receivedTotal, 200);
  assert.equal(summary.balance, 150);
  assert.deepEqual(summary.resources[0], {
    id: 'APT2',
    name: 'APT 2',
    bookings: 2,
    guests: 3,
    nights: 4,
    charge: 400,
    received: 200,
    grossTotal: 400,
    receivedTotal: 200,
    commission: 0,
    climateFee: 0,
    rentalSubTotal: 400,
    balance: 150,
  });
  assert.deepEqual(summary.customerTypes, [
    {
      id: '__none__',
      name: '',
      bookings: 2,
      guests: 3,
      nights: 4,
      charge: 400,
      received: 200,
      grossTotal: 400,
      receivedTotal: 200,
      commission: 0,
      climateFee: 0,
      rentalSubTotal: 400,
      balance: 150,
    },
  ]);

});

test('merges pass-through suggestions by rule id and preserves manual rows', () => {
  const rows = [
    { id: 'r1', name: 'Climate fee', amount: '16.00', note: '2 night(s) x 8.00 (rule)', sourceRuleId: 'rule-high' },
    { id: 'r2', name: 'City tax', amount: '10.00', note: 'manual adjustment', sourceRuleId: '' },
    { id: 'r3', name: 'Climate fee', amount: '4.00', note: '2 nights (auto)', sourceRuleId: null },
  ];
  const { rows: next, skippedManual } = mergePassThroughSuggestions(rows, [
    { name: 'Climate fee', amount: '24.00', note: '3 night(s) x 8.00 (rule)', sourceRuleId: 'rule-high' },
    { name: 'City tax', amount: '12.00', note: '3 night(s) x 4.00 (rule)', sourceRuleId: 'rule-city' },
    { name: 'Tourism tax', amount: '9.00', note: '3 night(s) x 3.00 (rule)', sourceRuleId: 'rule-tourism' },
  ], { createId: () => 'new-1' });

  assert.equal(next.find((r) => r.id === 'r1').amount, '24.00');
  assert.deepEqual(next.find((r) => r.id === 'r2'), rows[1]);
  assert.equal(next.find((r) => r.id === 'r3').amount, '4.00');
  assert.equal(next.find((r) => r.id === 'new-1').name, 'Tourism tax');
  assert.deepEqual(skippedManual, ['City tax']);

  const legacy = mergePassThroughSuggestions(
    [{ id: 'old', name: 'Climate fee', amount: '4.00', note: '2 nights (auto)', sourceRuleId: null }],
    [{ name: 'Climate fee', amount: '24.00', note: '3 night(s) x 8.00 (rule)', sourceRuleId: 'rule-high' }],
  );
  assert.equal(legacy.rows[0].amount, '24.00');
  assert.equal(legacy.rows[0].sourceRuleId, 'rule-high');
  assert.deepEqual(legacy.skippedManual, []);
});

test('summarizes API-shaped bookings using grossTotal and receivedTotal', () => {
  const summary = summarizeBookings([
    {
      id: 'api-1',
      assetId: 'APT2',
      status: 'active',
      numOfGuests: 2,
      numOfNights: 2,
      grossTotal: 1000,
      receivedTotal: 300,
      costsTotal: 250,
      passThroughTotal: 6,
      balance: 700,
    },
  ], roomMode);

  assert.equal(summary.grossTotal, 1000);
  assert.equal(summary.receivedTotal, 300);
  assert.equal(summary.balance, 700);
  assert.equal(summary.resources[0].grossTotal, 1000);
  assert.equal(summary.resources[0].receivedTotal, 300);
  assert.equal(summary.customerTypes[0].grossTotal, 1000);
  assert.equal(summary.customerTypes[0].receivedTotal, 300);
});

test('builds a PDF export URL with the selected resource type, date range, and language', () => {
  const url = new URL(bookingPdfUrl('2026-07-01', '2026-07-31', 'fr', 'rooms'), 'http://localhost');

  assert.equal(url.pathname, '/api/v1/booking/export/pdf');
  assert.equal(url.searchParams.get('fromDate'), '01/07/2026');
  assert.equal(url.searchParams.get('toDate'), '31/07/2026');
  assert.equal(url.searchParams.get('lang'), 'fr');
  assert.equal(url.searchParams.get('type'), 'rooms');
});

test('returns unavailable room ids for the selected date range (excluding selected booking)', () => {
  const bookings = [
    { id: 'a', assetId: 'APT2', status: 'active', startDate: '20/06/2026', endDate: '23/06/2026' },
    { id: 'b', assetId: 'APT6', status: 'paid', startDate: '21/06/2026', endDate: '22/06/2026' },
    { id: 'c', assetId: 'APT2', status: 'cancelled', startDate: '20/06/2026', endDate: '23/06/2026' },
  ];
  const unavailable = getUnavailableRoomIds({
    startDate: '2026-06-22',
    endDate: '2026-06-24',
    bookings,
    assetIds: ['APT2', 'APT6', 'APT9'],
    ignoredBookingId: null,
  });
  assert.deepEqual([...unavailable].sort(), ['APT2']);

  const unavailableWhenEditing = getUnavailableRoomIds({
    startDate: '2026-06-22',
    endDate: '2026-06-24',
    bookings,
    assetIds: ['APT2', 'APT6', 'APT9'],
    ignoredBookingId: 'a',
  });
  assert.deepEqual([...unavailableWhenEditing].sort(), []);
});

test('keeps a reported zero rental subtotal instead of recomputing it', () => {
  const summary = summarizeBookings([
    {
      assetId: 'APT2',
      status: 'active',
      grossTotal: 100,
      climateFee: 20,
      rentalSubTotal: 0,
    },
  ], roomMode);

  assert.equal(summary.rentalSubTotal, 0);
  assert.equal(summary.resources[0].rentalSubTotal, 0);
});

test('toBookingPayload normalizes trimmed fields, blank customerTypeId, and dueDate', () => {
  const payload = toBookingPayload({
    name: '  Alex  ',
    numOfGuests: '2',
    agency: 'walkin',
    assetId: 'APT2',
    customerTypeId: '   ',
    country: '  GR  ',
    startDate: '2026-03-08',
    endDate: '2026-03-11',
    grossTotal: '',
    costsTotal: '',
    receivedTotal: '',
    dueDate: '2026-03-15',
    status: 'active',
    identification: ' ID1 ',
    afm: ' 123 ',
    email: '  ',
    tel: ' 210 ',
    voucher: ' V1 ',
    taxRefNumber: ' T1 ',
    invoiceNumber: ' INV1 ',
    platformReservationId: ' PLAT-9 ',
    extraInfo: '  note  ',
  });

  assert.equal(payload.name, 'Alex');
  assert.equal(payload.country, 'GR');
  assert.equal(payload.customerTypeId, null);
  assert.equal(payload.email, null);
  assert.equal(payload.tel, '210');
  assert.equal(payload.voucher, 'V1');
  assert.equal(payload.taxRefNumber, 'T1');
  assert.equal(payload.invoiceNumber, 'INV1');
  assert.equal(payload.platformReservationId, 'PLAT-9');
  assert.equal(payload.extraInfo, 'note');
  assert.equal(payload.dueDate, '15/03/2026');

  const noDueDate = toBookingPayload({ ...bookingToForm({}), startDate: '2026-03-08', endDate: '2026-03-09', name: 'A', numOfGuests: '1', agency: 'walkin', assetId: 'APT2', status: 'active', dueDate: '' });
  assert.equal(noDueDate.dueDate, null);
});
