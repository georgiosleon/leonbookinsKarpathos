// Single category catalog shared by booking costs and property expenses.
// Mirrors com.leonsoft.models.ExpenseCategoryOption on the backend.
export const FINANCE_CATEGORIES = [
  { id: 'COMMISSION', label: 'Commission/Platform', emoji: '💻' },
  { id: 'CLEANING', label: 'Cleaning', emoji: '🧹' },
  { id: 'EXTRA_CLEANING', label: 'Extra cleaning', emoji: '🧽' },
  { id: 'LAUNDRY', label: 'Laundry', emoji: '🧺' },
  { id: 'SUPPLIES', label: 'Supplies', emoji: '🧴' },
  { id: 'MAINTENANCE', label: 'Maintenance / Repairs', emoji: '🔧' },
  { id: 'UTILITIES', label: 'Utilities', emoji: '💡' },
  { id: 'PLATFORM_FEE', label: 'Platform fee', emoji: '💻' },
  { id: 'TAXES', label: 'Taxes', emoji: '🧾' },
  { id: 'OTHER', label: 'Other', emoji: '📦' },
];

export const EXPENSE_CATEGORIES = FINANCE_CATEGORIES;

export const COST_CATEGORIES = FINANCE_CATEGORIES.map(({ id, label, emoji }) => ({ value: id, labelKey: label, emoji }));

const CATEGORY_BY_ID = new Map(FINANCE_CATEGORIES.map((c) => [c.id, c]));

export function financeCategoryLabel(id, translate = (value) => value) {
  if (!id) return '—';
  const found = CATEGORY_BY_ID.get(String(id).trim().toUpperCase());
  return found ? `${found.emoji} ${translate(found.label)}` : id;
}

export function equivalentCostCategories(expenseCategoryId) {
  const id = expenseCategoryId ? String(expenseCategoryId).trim().toUpperCase() : '';
  switch (id) {
    case 'CLEANING':
    case 'EXTRA_CLEANING': return ['CLEANING', 'EXTRA_CLEANING'];
    case 'COMMISSION':
    case 'PLATFORM_FEE': return ['COMMISSION', 'PLATFORM_FEE'];
    case 'LAUNDRY': return ['LAUNDRY'];
    case 'SUPPLIES': return ['SUPPLIES'];
    case 'MAINTENANCE': return ['MAINTENANCE'];
    case 'UTILITIES': return ['UTILITIES'];
    case 'TAXES': return ['TAXES'];
    case 'OTHER': return ['OTHER'];
    default: return [];
  }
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
