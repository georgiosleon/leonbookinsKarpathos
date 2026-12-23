import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpensesSection } from './ExpensesSection.jsx';
import { createExpense, fetchBookings, fetchExpenses, fetchResources } from '../bookingApi.js';

vi.mock('../bookingApi.js', () => ({
  createExpense: vi.fn(),
  deleteExpense: vi.fn(),
  fetchBookings: vi.fn(),
  fetchExpenses: vi.fn(),
  fetchResources: vi.fn(),
  updateExpense: vi.fn(),
}));

vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ locale: 'en-GB', t: (key) => key }),
  formatMoney: (v) => String(v),
}));

describe('ExpensesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchExpenses.mockResolvedValue([]);
    fetchResources.mockResolvedValue([{ id: 'room-1', name: 'APT 1' }]);
    fetchBookings.mockResolvedValue([]);
    createExpense.mockResolvedValue({
      id: 'exp-1',
      propertyId: 'room-1',
      categoryId: 'CLEANING',
      expenseDate: '2026-01-15',
      amount: 12.5,
      vendor: 'ACME',
      note: '',
      bookingId: null,
    });
  });

  it('rejects invalid amount and does not submit', async () => {
    render(<ExpensesSection />);
    await screen.findByRole('heading', { name: 'Expenses' });

    fireEvent.change(screen.getByLabelText('Property'), { target: { value: 'room-1' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-01-15' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'CLEANING' } });
    fireEvent.change(screen.getByLabelText('Amount (€)'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid amount.');
    expect(createExpense).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Amount (€)'), { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid amount.');
    expect(createExpense).not.toHaveBeenCalled();
  });

  it('submits a valid expense', async () => {
    render(<ExpensesSection />);
    await screen.findByRole('heading', { name: 'Expenses' });

    fireEvent.change(screen.getByLabelText('Property'), { target: { value: 'room-1' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-01-15' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'CLEANING' } });
    fireEvent.change(screen.getByLabelText('Amount (€)'), { target: { value: '12.50' } });
    fireEvent.change(screen.getByLabelText('Vendor'), { target: { value: 'ACME' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    await waitFor(() => expect(createExpense).toHaveBeenCalledWith({
      propertyId: 'room-1',
      bookingId: null,
      categoryId: 'CLEANING',
      expenseDate: '2026-01-15',
      amount: 12.5,
      vendor: 'ACME',
      note: null,
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('Expense added.');
  });

  it('blocks a linked expense that duplicates a booking cost category', async () => {
    fetchBookings.mockResolvedValue([{
      id: 'b1', roomId: 'room-1', roomName: 'APT 1', name: 'Guest',
      startDate: '15/01/2026', endDate: '17/01/2026',
      costs: [{ category: 'CLEANING', amount: 40 }],
    }]);

    render(<ExpensesSection />);
    await waitFor(() => expect(fetchBookings).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Property'), { target: { value: 'room-1' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-01-15' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'CLEANING' } });
    fireEvent.change(screen.getByLabelText('Amount (€)'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('Linked booking (optional)'), { target: { value: 'b1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('double counting');
    expect(createExpense).not.toHaveBeenCalled();
  });
});
