import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookingForm } from './BookingForm.jsx';
import { suggestPassThroughs } from '../bookingApi.js';

vi.mock('../bookingApi.js', () => ({
  suggestPassThroughs: vi.fn(),
}));

vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({
    locale: 'en-GB',
    t: (key, values) => key.replace(/\{(\w+)\}/g, (_, name) => values?.[name] ?? ''),
  }),
  formatMoney: (value) => String(value),
}));

const mode = {
  resourceLabel: 'Room',
  resources: [{ id: 'APT2', text: 'APT 2', active: true }],
  statuses: [{ id: 'active', text: 'Active' }],
  agencies: [{ id: 'bookingcom', text: 'Booking.com' }],
};

const form = {
  startDate: '2026-12-12',
  endDate: '2026-12-15',
  roomId: 'APT2',
  status: 'active',
  numOfGuests: '2',
  name: 'Test Guest',
  agency: 'bookingcom',
  country: '',
  charge: '',
  commission: '',
  received: '',
  extraInfo: '',
  identification: '',
  afm: '',
  email: '',
  tel: '',
  voucher: '',
  taxRefNumber: '',
  invoiceNumber: '',
  platformReservationId: '',
};

describe('BookingForm', () => {
  it('renders booking fields without the email import helper', () => {
    render(
      <BookingForm
        mode={mode}
        form={form}
        onChange={vi.fn()}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    expect(screen.getByLabelText('Name *')).toHaveValue('Test Guest');
    expect(screen.getByLabelText('From *')).toHaveValue('2026-12-12');
    expect(screen.queryByText('Import from Booking.com email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fill form' })).not.toBeInTheDocument();
  });

  it('updates form values through onChange', () => {
    const onChange = vi.fn();
    render(
      <BookingForm
        mode={mode}
        form={form}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Updated Guest' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ name: 'Updated Guest' }));
  });

  it('shows financial totals and editable ledger rows', () => {
    const financialForm = {
      ...form,
      grossTotal: '500',
      payments: [{ id: 'p1', paymentDate: '2026-12-12', amount: '200', method: 'Cash', note: 'Deposit' }],
      costs: [{ id: 'c1', costDate: '2026-12-12', category: 'COMMISSION', amount: '50', note: '' }],
      passThroughs: [{ id: 'pt1', name: 'Climate fee', amount: '30', note: '' }],
    };
    const onChange = vi.fn();
    render(
      <BookingForm
        mode={mode}
        form={financialForm}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Financials' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Payments received' })).toBeInTheDocument();
    expect(screen.getAllByText('300').length).toBeGreaterThan(0); // Balance KPI and reconciliation
    expect(screen.getAllByText('420').length).toBeGreaterThan(0); // Net KPI and reconciliation

    fireEvent.change(screen.getByLabelText('Payments received Amount (€) 1'), { target: { value: '250' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      payments: [expect.objectContaining({ amount: '250' })],
    }));
  });

  it('asks before removing a financial row with data', () => {
    const financialForm = {
      ...form,
      payments: [{ id: 'p1', paymentDate: '2026-12-12', amount: '200', method: 'Cash', note: 'Deposit' }],
    };
    const onChange = vi.fn();
    render(
      <BookingForm
        mode={mode}
        form={financialForm}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove payment 1' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Remove this payment?');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ payments: [] }));
  });

  it('offers a Mark paid shortcut for outstanding balances', () => {
    const onChange = vi.fn();
    render(
      <BookingForm
        mode={mode}
        form={{ ...form, grossTotal: '500' }}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Mark paid/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Add a payment of 500 to mark this booking fully paid?');
    fireEvent.click(screen.getByRole('button', { name: 'Mark paid' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      payments: [expect.objectContaining({ amount: '500.00' })],
    }));
  });

  it('disables auto-calc until a room and valid stay are selected', () => {
    render(
      <BookingForm
        mode={mode}
        form={{ ...form, roomId: '', startDate: '2026-12-12', endDate: '2026-12-12' }}
        onChange={vi.fn()}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    expect(screen.getByRole('button', { name: 'Auto-calc climate fee' })).toBeDisabled();
    expect(screen.getByText('Select a room and stay dates first')).toBeInTheDocument();
  });

  it('adds suggested pass-throughs and offers to add the fee to Gross total', async () => {
    suggestPassThroughs.mockResolvedValue([
      { name: 'Climate fee', amount: '24.00', note: '3 night(s) x 8.00 (rule)', sourceRuleId: 'rule-high' },
    ]);
    const onChange = vi.fn();
    const { rerender } = render(
      <BookingForm
        mode={mode}
        form={{ ...form, grossTotal: '500' }}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );

    await vi.waitFor(() => expect(suggestPassThroughs).toHaveBeenCalled());
    const autoCalcButton = screen.getByRole('button', { name: 'Auto-calc climate fee' });
    expect(autoCalcButton).toBeEnabled();
    fireEvent.click(autoCalcButton);
    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
        passThroughs: [expect.objectContaining({ name: 'Climate fee', amount: '24.00', sourceRuleId: 'rule-high' })],
      }));
    });
    expect(await screen.findByRole('button', { name: 'Add 24 to Gross total' })).toBeInTheDocument();

    const updatedForm = onChange.mock.calls.at(-1)[0];
    rerender(
      <BookingForm
        mode={mode}
        form={updatedForm}
        onChange={onChange}
        onSubmit={vi.fn((event) => event.preventDefault())}
        onReset={vi.fn()}
        saveMode="edit"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add 24 to Gross total' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ grossTotal: '524.00' }));
  });
});
