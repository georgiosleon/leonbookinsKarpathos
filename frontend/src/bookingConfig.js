export const AGENCY_EMOJIS = {
  direct: '🌐',
  abnb: '🏠',
  bookingcom: '🔵',
  walkin: '🚶',
  vrbo: '🏖️',
  expedia: '✈️',
  agoda: '🏨',
  tripcom: '🧳',
  hotelscom: '🛎️',
  tui: '🌴',
  jet2holidays: '☀️',
};

const roomAgencies = [
  { id: 'direct', text: 'Direct / Website', emoji: '🌐' },
  { id: 'abnb', text: 'AirBnB', emoji: '🏠' },
  { id: 'bookingcom', text: 'Booking.com', emoji: '🔵' },
  { id: 'walkin', text: 'Walk-in', emoji: '🚶' },
  { id: 'vrbo', text: 'Vrbo', emoji: '🏖️' },
  { id: 'expedia', text: 'Expedia', emoji: '✈️' },
  { id: 'agoda', text: 'Agoda', emoji: '🏨' },
  { id: 'tripcom', text: 'Trip.com', emoji: '🧳' },
  { id: 'hotelscom', text: 'Hotels.com', emoji: '🛎️' },
  { id: 'tui', text: 'TUI', emoji: '🌴' },
  { id: 'jet2holidays', text: 'Jet2holidays', emoji: '☀️' },
];

export const bookingModes = {
  rooms: {
    id: 'rooms',
    resourceLabel: 'Room',
    resources: [],
    agencies: roomAgencies,
    statuses: [
      { id: 'active', text: 'Active', emoji: '🔵' },
      { id: 'paid', text: 'Paid', emoji: '✅' },
      { id: 'closed', text: 'Closed', emoji: '⚫' },
      { id: 'cancelled', text: 'Cancelled', emoji: '🔴' },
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

export function resourcesForMode(resources, mode) {
  const mapped = resources
    .filter((resource) => resource.type === mode.id)
    .map((resource) => ({
      id: resource.id,
      text: resource.name,
      color: '#A7A9AC',
      active: resource.active !== false,
      displayOrder: resource.displayOrder ?? null,
      housekeepingStatus: resource.housekeepingStatus || 'CLEAN',
    }));

  return mapped.sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return left.text.localeCompare(right.text);
  });
}

export function isBookableStatus(statusId) {
  return statusId === 'active' || statusId === 'paid';
}

export function blocksAvailabilityStatus(statusId) {
  return statusId === 'active' || statusId === 'paid' || statusId === 'closed';
}

export const guestCounts = [1, 2, 3, 4, 5, 6];
export const timelineStatuses = {
  bookable: ['active', 'paid', 'closed'],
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
