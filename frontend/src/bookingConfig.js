const roomAgencies = [
  { id: 'abnb', text: 'AirBnB' },
  { id: 'bookingcom', text: 'Booking.com' },
  { id: 'walkin', text: 'Walk-in' },
  { id: 'closed', text: 'Closed' },
];

export const bookingModes = {
  rooms: {
    id: 'rooms',
    resourceLabel: 'Room',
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

export function resourcesForMode(resources, mode) {
  const mapped = resources
    .filter((resource) => resource.type === mode.id)
    .map((resource) => ({
      id: resource.id,
      text: resource.name,
      color: '#A7A9AC',
      active: resource.active !== false,
      rentalTaxPerNight: Number(resource.rentalTaxPerNight) || 0,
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
