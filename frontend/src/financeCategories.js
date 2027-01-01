// Category options come from /api/v1/options; this module holds only the
// duplicate-detection equivalence logic shared by booking costs and expenses.

export const CATEGORY_EQUIVALENTS = {
  CLEANING: ['CLEANING', 'EXTRA_CLEANING'],
  EXTRA_CLEANING: ['CLEANING', 'EXTRA_CLEANING'],
  COMMISSION: ['COMMISSION', 'PLATFORM_FEE'],
  PLATFORM_FEE: ['COMMISSION', 'PLATFORM_FEE'],
  LAUNDRY: ['LAUNDRY'],
  SUPPLIES: ['SUPPLIES'],
  MAINTENANCE: ['MAINTENANCE'],
  UTILITIES: ['UTILITIES'],
  TAXES: ['TAXES'],
  OTHER: ['OTHER'],
};

export function categoriesFromOptions(options, key = 'expenseCategories') {
  return (options?.[key] || []).map((c) => ({
    id: c.id,
    label: c.label || c.id,
    emoji: c.emoji || '',
  }));
}

export function financeCategoryLabel(id, translate = (value) => value, categories = []) {
  if (!id) return '—';
  const normalized = String(id).trim().toUpperCase();
  const found = categories.find((c) => c.id === normalized);
  return found ? `${found.emoji ? `${found.emoji} ` : ''}${translate(found.label)}` : id;
}

export function equivalentCostCategories(expenseCategoryId) {
  const id = expenseCategoryId ? String(expenseCategoryId).trim().toUpperCase() : '';
  return CATEGORY_EQUIVALENTS[id] || [];
}

export function duplicateBookingCosts(expense, bookings = [], expenses = []) {
  const linkedBooking = bookings.find((b) => b.id === expense.bookingId);
  if (!linkedBooking) return [];
  const equivalents = equivalentCostCategories(expense.categoryId);
  if (!equivalents.length) return [];
  const costs = (linkedBooking.costs || []).filter((c) => equivalents.includes(String(c.category || '').trim().toUpperCase()));
  const others = expenses.filter((e) => e.id !== expense.id && e.bookingId === expense.bookingId
    && equivalents.includes(String(e.categoryId || '').trim().toUpperCase()));
  return [...costs.map((c) => ({ source: 'bookingCost', category: c.category, amount: Number(c.amount) || 0 })),
    ...others.map((e) => ({ source: 'expense', category: e.categoryId, amount: Number(e.amount) || 0 }))];
}
