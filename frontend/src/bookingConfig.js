// Asset-type catalog derived entirely from /api/v1/options.
// No asset type is hard-coded; adding a type is a backend catalog/data change.

export function resourcesForMode(resources, modeOrId) {
  const id = typeof modeOrId === 'string' ? modeOrId : modeOrId?.id;
  return (resources || [])
    .filter((resource) => resource.type === id)
    .map((resource) => ({
      id: resource.id,
      text: resource.name,
      color: '#A7A9AC',
      active: resource.active !== false,
      displayOrder: resource.displayOrder ?? null,
      housekeepingStatus: resource.housekeepingStatus || 'CLEAN',
    }))
    .sort((left, right) => {
      const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return left.text.localeCompare(right.text);
    });
}

export function buildBookingConfig(options = {}) {
  const types = options.assetTypes || [];
  const statuses = (options.statuses || []).map((s) => ({ id: s.id, text: s.label, emoji: s.emoji }));
  const agencies = (options.agencies || []).map((a) => ({
    id: a.id,
    text: a.label || a.name,
    name: a.label || a.name,
    emoji: a.emoji || '',
    active: a.active !== false,
    displayOrder: a.displayOrder ?? null,
  }));
  const customerTypes = (options.customerTypes || []).map((c) => ({
    id: c.id,
    name: c.label || c.name,
    label: c.label || c.name,
    emoji: c.emoji || '',
    active: c.active !== false,
  }));
  const guestCounts = (options.guestCounts || []).map((g) => ({
    value: g.value ?? Number(g.id),
    label: g.label || `${g.value ?? g.id}P`,
    emoji: g.emoji || '',
    active: g.active !== false,
    displayOrder: g.displayOrder ?? null,
  }));
  const countries = options.countries || [];
  const bookingModes = {};
  for (const type of types) {
    bookingModes[type.id] = {
      id: type.id,
      label: type.label,
      emoji: type.emoji || '',
      resourceLabel: type.label,
      resources: resourcesForMode(options.assets, type.id),
      agencies,
      statuses,
      customerTypes,
      guestCounts,
      countries,
      timelinePrefix: `${type.emoji || ''} `,
      timelineGuestLabel: '👤',
      unavailableMessage: 'Resource is not available for those dates.',
      preventOverlap: type.preventOverlap,
      housekeeping: type.housekeeping,
      statutoryReports: type.statutoryReports,
      attributeFields: type.attributeFields || [],
      statutoryLinks: options.statutoryReports?.[type.id] || [],
      paymentMethods: options.paymentMethods || [],
      costCategories: options.costCategories || [],
      passThroughNames: options.passThroughNames || [],
      expenseCategories: options.expenseCategories || [],
      housekeepingStatuses: options.housekeepingStatuses || [],
    };
  }
  return {
    bookingModes,
    options,
    allowedResourceTypes: types.map((t) => t.id),
  };
}

export function getBookingMode(type, allowedResourceTypes = [], config = null) {
  const modes = config?.bookingModes || {};
  const allowed = Array.isArray(allowedResourceTypes) && allowedResourceTypes.length
    ? allowedResourceTypes
    : Object.keys(modes);
  const requested = allowed.includes(type) ? type : allowed[0];
  if (modes[requested]) return modes[requested];
  return {
    id: requested || '',
    resourceLabel: requested || 'Resource',
    emoji: '',
    resources: [],
    agencies: [],
    statuses: [],
    customerTypes: [],
    guestCounts: [],
    countries: [],
    timelinePrefix: '',
    timelineGuestLabel: '👤',
    unavailableMessage: 'Resource is not available for those dates.',
    statutoryLinks: [],
    attributeFields: [],
    paymentMethods: [],
    costCategories: [],
    passThroughNames: [],
    expenseCategories: [],
    housekeepingStatuses: [],
  };
}

export function isBookableStatus(statusId) {
  return statusId === 'active' || statusId === 'paid';
}

export function blocksAvailabilityStatus(statusId) {
  return statusId === 'active' || statusId === 'paid' || statusId === 'closed';
}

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
