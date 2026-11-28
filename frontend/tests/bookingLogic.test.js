import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultBookingSaveMode,
  getInitialBookingSaveMode,
  resolveBookingSaveMode,
  storeBookingSaveMode,
} from '../src/appConfig.js';
import {
  bookingModes,
  bookingsForTimeline,
  resourcesForMode,
  shouldStackTimeline,
} from '../src/bookingConfig.js';
import {
  bookingToForm,
  estimateBalance,
  estimateRentalTax,
  europeanToIsoDate,
  hasAvailabilityConflict,
  isoToEuropeanDate,
  nightsBetween,
  toBookingPayload,
  toTimelineItem,
} from '../src/bookingLogic.js';
import {
  selectBookingsForReport,
  summarizeBookings,
} from '../src/reportLogic.js';
import { bookingPdfUrl } from '../src/bookingApi.js';
import { getInitialTheme, resolveTheme, storeTheme } from '../src/theme.js';
import { reportDocument } from '../src/reportDocument.js';

const managedResources = [
  { id: 'APT2', type: 'rooms', name: 'APT 2', active: true },
  { id: 'CAR1', type: 'cars', name: 'CAR 1', active: true },
];
const roomMode = {
  ...bookingModes.rooms,
  resources: resourcesForMode(managedResources, bookingModes.rooms),
};
const carMode = {
  ...bookingModes.cars,
  resources: resourcesForMode(managedResources, bookingModes.cars),
};

const shuffledResources = [
  { id: 'TSI', type: 'rooms', name: 'TSI' },
  { id: 'APT5', type: 'rooms', name: 'APT 5' },
  { id: 'NEW1', type: 'rooms', name: 'New room' },
  { id: 'MER', type: 'rooms', name: 'MERTONAS' },
  { id: 'STU10', type: 'rooms', name: 'STU 10' },
  { id: 'MYR3', type: 'rooms', name: 'MYR3' },
  { id: 'APT2', type: 'rooms', name: 'APT 2' },
  { id: 'STU7', type: 'rooms', name: 'STU 7' },
  { id: 'POT', type: 'rooms', name: 'POTIDEION' },
  { id: 'MYR1', type: 'rooms', name: 'MYR1' },
  { id: 'STU12', type: 'rooms', name: 'STU 12' },
  { id: 'APT6', type: 'rooms', name: 'APT 6' },
  { id: 'STU8', type: 'rooms', name: 'STU 8' },
  { id: 'MYR4', type: 'rooms', name: 'MYR4' },
  { id: 'STU9', type: 'rooms', name: 'STU 9' },
  { id: 'STU11', type: 'rooms', name: 'STU 11' },
  { id: 'MYR2', type: 'rooms', name: 'MYR2' },
  { id: 'CAR1', type: 'cars', name: 'CAR 1' },
];

const expectedRoomOrder = [
  'APT2', 'APT5', 'APT6',
  'STU7', 'STU8', 'STU9', 'STU10', 'STU11', 'STU12',
  'POT', 'MER', 'MYR1', 'MYR2', 'MYR3', 'MYR4', 'TSI',
];

test('orders rooms consistently for the dropdown and both timelines', () => {
  const rooms = resourcesForMode(shuffledResources, bookingModes.rooms);
  assert.deepEqual(rooms.map(({ id }) => id), [...expectedRoomOrder, 'NEW1']);
});

test('falls back to normalized resource names when IDs change', () => {
  const renamedResources = shuffledResources.map((resource) => (
    resource.type === 'rooms'
      ? { ...resource, id: `generated-${resource.name.replace(/\s+/g, '-')}` }
      : resource
  ));
  const rooms = resourcesForMode(renamedResources, bookingModes.rooms);
  assert.deepEqual(
    rooms.map(({ text }) => text),
    [
      'APT 2', 'APT 5', 'APT 6',
      'STU 7', 'STU 8', 'STU 9', 'STU 10', 'STU 11', 'STU 12',
      'POTIDEION', 'MERTONAS', 'MYR1', 'MYR2', 'MYR3', 'MYR4', 'TSI',
      'New room',
    ],
  );
});

test('leaves vehicle resources in API order', () => {
  const cars = resourcesForMode(shuffledResources, bookingModes.cars);
  assert.deepEqual(cars.map(({ id }) => id), ['CAR1']);
});

test('converts and validates the API date format', () => {
  assert.equal(isoToEuropeanDate('2026-03-08'), '08/03/2026');
  assert.equal(europeanToIsoDate('08/03/2026'), '2026-03-08');
  assert.equal(europeanToIsoDate('31/02/2026'), '');
  assert.equal(europeanToIsoDate('8/3/2026'), '');
});

test('calculates display-only night, tax, and balance estimates', () => {
  assert.equal(nightsBetween('2026-03-08', '2026-03-11'), 3);
  assert.equal(nightsBetween('2026-03-11', '2026-03-08'), -3);
  assert.equal(estimateRentalTax('2026-03-08', '2026-03-11', { rentalTaxPerNight: 12.5 }), 37.5);
  assert.equal(estimateRentalTax('2026-03-11', '2026-03-08', { rentalTaxPerNight: 12.5 }), 0);
  assert.equal(estimateBalance('100.50', '20', '5.25', '2.00'), 73.25);
});

test('availability conflicts only for overlapping bookable bookings in the same resource', () => {
  const existing = [{
    resourceId: 'APT2',
    startDate: '10/07/2026',
    endDate: '13/07/2026',
    status: 'active',
  }];
  const candidate = {
    resourceId: 'APT2',
    startDate: '12/07/2026',
    endDate: '14/07/2026',
    status: 'paid',
  };

  assert.equal(hasAvailabilityConflict(candidate, existing), true);
  assert.equal(hasAvailabilityConflict({ ...candidate, startDate: '13/07/2026' }, existing), false);
  assert.equal(hasAvailabilityConflict({ ...candidate, resourceId: 'APT5' }, existing), false);
  assert.equal(hasAvailabilityConflict({ ...candidate, status: 'cancelled' }, existing), false);
  assert.equal(hasAvailabilityConflict(candidate, [{ ...existing[0], id: 'existing' }], 'existing'), false);
});

test('maps API records to form fields and back to a backend-authoritative create payload', () => {
  const booking = {
    id: 'existing-id',
    name: 'Alex',
    numOfGuests: 2,
    agency: 'walkin',
    resourceId: 'APT2',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    numOfNights: 3,
    charge: 100,
    received: 20,
    commission: 5,
    balance: 75,
    platformReservationId: 'PLAT-123',
    status: 'active',
  };
  const form = bookingToForm(booking);
  assert.equal(form.startDate, '2026-03-08');
  assert.equal(form.numOfGuests, '2');

  const payload = toBookingPayload(form);
  assert.equal(payload.startDate, '08/03/2026');
  assert.equal(payload.endDate, '11/03/2026');
  assert.equal(payload.platformReservationId, 'PLAT-123');
  assert.equal(Object.hasOwn(payload, 'numOfNights'), false);
  assert.equal(Object.hasOwn(payload, 'balance'), false);
  assert.equal(Object.hasOwn(payload, 'rentalTax'), false);
  assert.equal(Object.hasOwn(payload, 'id'), false);
});

test('creates safe timeline labels and maps managed resources to a mode', () => {
  const item = toTimelineItem({
    id: 'booking-1',
    resourceId: 'APT2',
    name: '<img src=x>',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    numOfNights: 3,
    numOfGuests: 2,
    status: 'active',
  }, roomMode);

  assert.match(item.content, /&lt;img src=x&gt;/);
  assert.equal(item.group, 'APT2');
  assert.deepEqual(roomMode.resources, [{ id: 'APT2', text: 'APT 2', active: true, rentalTaxPerNight: 0 }]);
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
      resourceId: 'APT2',
      startDate: '08/03/2026',
      endDate: '11/03/2026',
      status: 'cancelled',
    },
    {
      id: 'cancelled-2',
      name: 'Alex',
      resourceId: 'APT2',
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
    resourceId: 'APT2',
    name: 'Alex',
    startDate: '08/03/2026',
    endDate: '11/03/2026',
    status: 'cancelled',
    agency: 'walkin',
  }, bookingModes.rooms);

  assert.equal(item.className, 'walkin booking-cancelled');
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

test('resolves and persists the theme preference', () => {
  const previousWindow = globalThis.window;
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
    matchMedia: () => ({ matches: true }),
  };

  try {
    assert.equal(getInitialTheme(), 'dark');
    assert.equal(resolveTheme('light'), 'light');
    assert.equal(storeTheme('dark'), 'dark');
    assert.equal(getInitialTheme(), 'dark');
    assert.throws(() => resolveTheme('blue'), /Use "light" or "dark"/);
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
    assert.equal(getInitialTheme(), 'light');
    assert.equal(storeTheme('dark'), 'dark');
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
    assert.equal(getInitialTheme(), 'light');
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});

test('creates a standalone report document with theme-specific colors', () => {
  assert.match(reportDocument('<table></table>', 'dark'), /color-scheme: dark/);
  assert.match(reportDocument('<table></table>', 'dark'), /#151b26/);
  assert.match(reportDocument('<table></table>', 'light'), /color-scheme: light/);
  assert.match(reportDocument('<table></table>', 'light'), /#ffffff/);
  assert.match(reportDocument('<table></table>', 'light', 'el'), /<html lang="el">/);
  assert.match(reportDocument('<table></table>', 'light', 'fr'), /<html lang="fr">/);
  assert.match(reportDocument('<table></table>', 'light', 'fr"><script>'), /<html lang="en">/);
});

test('filters report records by selected mode and inclusive arrival-date range', () => {
  const bookings = [
    { id: 'inside', resourceId: 'APT2', startDate: '10/07/2026', status: 'active' },
    { id: 'before', resourceId: 'APT2', startDate: '30/06/2026', status: 'active' },
    { id: 'other-mode', resourceId: 'CAR1', startDate: '10/07/2026', status: 'active' },
    { id: 'cancelled', resourceId: 'APT2', startDate: '10/07/2026', status: 'cancelled' },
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
  assert.deepEqual(
    selectBookingsForReport(bookings, carMode, '2026-07-01', '2026-07-31')
      .map(({ id }) => id),
    ['other-mode'],
  );
});

test('summarizes active financials by resource and counts cancellations separately', () => {
  const summary = summarizeBookings([
    {
      id: 'active',
      resourceId: 'APT2',
      status: 'active',
      numOfGuests: 2,
      numOfNights: 3,
      charge: 300,
      received: 100,
      balance: 150,
    },
    {
      id: 'paid',
      resourceId: 'APT2',
      status: 'paid',
      numOfGuests: 1,
      numOfNights: 1,
      charge: 100,
      received: 100,
      balance: 0,
    },
    {
      id: 'cancelled',
      resourceId: 'APT2',
      status: 'cancelled',
      numOfGuests: 4,
      numOfNights: 5,
      charge: 500,
      received: 250,
      balance: 250,
    },
  ], roomMode);

  assert.equal(summary.totalBookings, 3);
  assert.equal(summary.activeBookings, 2);
  assert.equal(summary.cancelledBookings, 1);
  assert.equal(summary.guests, 3);
  assert.equal(summary.nights, 4);
  assert.equal(summary.charge, 400);
  assert.equal(summary.received, 200);
  assert.equal(summary.rentalTax, 0);
  assert.equal(summary.balance, 150);
  assert.deepEqual(summary.resources[0], {
    id: 'APT2',
    name: 'APT 2',
    bookings: 2,
    guests: 3,
    nights: 4,
    charge: 400,
    received: 200,
    rentalTax: 0,
    rentalSubTotal: 400,
    balance: 150,
  });

});

test('builds a PDF export URL with the selected resource type, date range, and language', () => {
  const url = new URL(bookingPdfUrl('2026-07-01', '2026-07-31', 'fr', 'cars'), 'http://localhost');

  assert.equal(url.pathname, '/api/v1/booking/export/pdf');
  assert.equal(url.searchParams.get('fromDate'), '01/07/2026');
  assert.equal(url.searchParams.get('toDate'), '31/07/2026');
  assert.equal(url.searchParams.get('lang'), 'fr');
  assert.equal(url.searchParams.get('type'), 'cars');
});

test('keeps a reported zero rental subtotal instead of recomputing it', () => {
  const summary = summarizeBookings([
    {
      resourceId: 'APT2',
      status: 'active',
      charge: 100,
      rentalTax: 20,
      rentalSubTotal: 0,
    },
  ], roomMode);

  assert.equal(summary.rentalSubTotal, 0);
  assert.equal(summary.resources[0].rentalSubTotal, 0);
});
