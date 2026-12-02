const roomAgencies = [
  { id: 'abnb', text: 'AirBnB' },
  { id: 'bookingcom', text: 'Booking.com' },
  { id: 'walkin', text: 'Walk-in' },
  { id: 'closed', text: 'Closed' },
];

export const bookingModes = {
  rooms: {
    id: 'rooms',
    title: 'Resource Planner',
    resourceLabel: 'Resource',
    resources: [],
    agencies: roomAgencies,
    statuses: [
      { id: 'active', text: 'Active' },
      { id: 'cancelled', text: 'Cancelled' },
      { id: 'paid', text: 'Paid' },
    ],
    timelinePrefix: '',
    timelineGuestLabel: '👤',
    unavailableMessage: 'Resource is not available for those dates.',
  },
};

export function getBookingMode(type, allowedResourceTypes = ['rooms']) {
  const allowed = Array.isArray(allowedResourceTypes) && allowedResourceTypes.length ? allowedResourceTypes : ['rooms'];
  const requested = allowed.includes(type) ? type : allowed[0];
  if (bookingModes[requested]) return bookingModes[requested];
  return bookingModes.rooms;
}

// Frontend-only display order for rooms. Matching by ID first keeps the order
// stable; normalized names are a fallback if a fresh DB uses different IDs.
const roomResourceOrder = [
  { id: 'APT2', names: ['APT 2'] },
  { id: 'APT5', names: ['APT 5'] },
  { id: 'APT6', names: ['APT 6'] },
  { id: 'STU7', names: ['STU 7'] },
  { id: 'STU8', names: ['STU 8'] },
  { id: 'STU9', names: ['STU 9'] },
  { id: 'STU10', names: ['STU 10'] },
  { id: 'STU11', names: ['STU 11'] },
  { id: 'STU12', names: ['STU 12'] },
  { id: 'POT', names: ['POTIDEION', 'POTIDEON'] },
  { id: 'MER', names: ['MERTONAS'] },
  { id: 'MYR1', names: ['MYR1', 'MYR 1', 'MYRTHEA 1'] },
  { id: 'MYR2', names: ['MYR2', 'MYR 2', 'MYRTHEA 2'] },
  { id: 'MYR3', names: ['MYR3', 'MYR 3', 'MYRTHEA 3'] },
  { id: 'MYR4', names: ['MYR4', 'MYR 4', 'MYRTHEA 4'] },
  { id: 'TSI', names: ['TSI', 'TSIGOUNAKI'] },
];

function normalizeResourceKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s\-_/.]/g, '');
}

const roomResourceOrderIndex = new Map(
  roomResourceOrder.flatMap(({ id, names }, index) => (
    [id, ...names].map((key) => [normalizeResourceKey(key), index])
  )),
);

const unorderedResourceIndex = roomResourceOrder.length;

function roomOrderIndex(resource) {
  const keys = [resource.id, resource.text];
  const indexes = keys
    .map((key) => roomResourceOrderIndex.get(normalizeResourceKey(key)))
    .filter((index) => index !== undefined);
  return indexes.length ? Math.min(...indexes) : unorderedResourceIndex;
}

export function resourcesForMode(resources, mode) {
  const mapped = resources
    .filter((resource) => resource.type === mode.id)
    .map((resource) => ({
      id: resource.id,
      text: resource.name,
      color: '#A7A9AC',
    }));

  if (mode.id !== 'rooms') {
    return mapped.sort((left, right) => left.text.localeCompare(right.text));
  }

  return mapped.sort((left, right) => {
    const leftIndex = roomOrderIndex(left);
    const rightIndex = roomOrderIndex(right);
    if (leftIndex !== rightIndex) return leftIndex - rightIndex;
    return left.text.localeCompare(right.text);
  });
}

export function isBookableStatus(statusId) {
  return statusId === 'active' || statusId === 'paid';
}

export function agencyForMode(mode, agencyId) {
  return mode.agencies.find((agency) => agency.id === agencyId) ?? mode.agencies[0];
}

export function statusForMode(mode, statusId) {
  return mode.statuses.find((status) => status.id === statusId) ?? mode.statuses[0];
}


export const guestCounts = [1, 2, 3, 4, 5, 6];
export const timelineStatuses = {
  bookable: ['active', 'paid'],
  cancelled: ['cancelled'],
};

export function bookingsForTimeline(bookings, timelineType) {
  const statuses = timelineStatuses[timelineType];
  if (!statuses) {
    throw new Error(`Unknown timeline type: ${timelineType}`);
  }
  return bookings.filter((booking) => statuses.includes(booking.status));
}

export function shouldStackTimeline(timelineType) {
  return timelineType === 'cancelled';
}
