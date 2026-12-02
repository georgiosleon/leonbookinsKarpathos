import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookingForm } from './BookingForm.jsx';

vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({
    locale: 'en-GB',
    t: (key, values) => key.replace(/\{(\w+)\}/g, (_, name) => values?.[name] ?? ''),
  }),
  formatMoney: (value) => String(value),
}));

const mode = {
  resourceLabel: 'Room',
  resources: [{ id: 'APT2', text: 'APT 2', active: true, rentalTaxPerNight: 0 }],
  statuses: [{ id: 'active', text: 'Active' }],
  agencies: [{ id: 'bookingcom', text: 'Booking.com' }],
};

const form = {
  startDate: '2026-12-12',
  endDate: '2026-12-15',
  resourceId: 'APT2',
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
});
