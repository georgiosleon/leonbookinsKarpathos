import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingPage } from './BookingPage.jsx';

const fetchBookings = vi.fn();
const fetchResources = vi.fn();
const fetchAvailabilitySettings = vi.fn();
const fetchCustomerTypes = vi.fn();
const fetchBookingAgencies = vi.fn();
const fetchGuestCountOptions = vi.fn();
const fetchMe = vi.fn();

let lastTimelineProps = [];

vi.mock('../bookingApi.js', () => ({
  deleteBooking: vi.fn(),
  logout: vi.fn(),
  fetchAvailabilitySettings: (...args) => fetchAvailabilitySettings(...args),
  fetchBookingAgencies: (...args) => fetchBookingAgencies(...args),
  fetchBookings: (...args) => fetchBookings(...args),
  fetchCustomerTypes: (...args) => fetchCustomerTypes(...args),
  fetchGuestCountOptions: (...args) => fetchGuestCountOptions(...args),
  fetchResources: (...args) => fetchResources(...args),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
  saveBooking: vi.fn(),
  updateBooking: vi.fn(),
}));

vi.mock('../usersApi.js', () => ({
  fetchMe: (...args) => fetchMe(...args),
}));

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: { role: 'ADMIN', username: 'admin' }, loading: false }),
}));

const t = (key, values) => key.replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? '');
vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ language: 'en', locale: 'en-GB', t }),
  formatMoney: (v) => `€${Number(v || 0).toFixed(2)}`,
}));

vi.mock('./LanguageSelector.jsx', () => ({ LanguageSelector: () => <div /> }));
vi.mock('./AppSupportActions.jsx', () => ({ AppSupportActions: () => <div /> }));
vi.mock('./ThemeSelector.jsx', () => ({ ThemeSelector: () => <div /> }));

vi.mock('./BookingTimeline.jsx', async () => {
  const React = await import('react');
  return {
    BookingTimeline: React.forwardRef(function BookingTimelineMock(props, ref) {
      lastTimelineProps.push(props);
      React.useImperativeHandle(ref, () => ({ moveToDate: vi.fn(), moveToToday: vi.fn(), shiftDays: vi.fn(), clearSelection: vi.fn() }));
      return <div data-testid={`timeline-${props.timelineType}`}>{props.bookings.map((b) => b.name).join(',')}</div>;
    }),
  };
});

describe('BookingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastTimelineProps = [];
    fetchBookings.mockResolvedValue([
      { id: '1', name: 'Maria K', tel: '6977', email: 'maria@test.com', startDate: '10/07/2026', endDate: '12/07/2026', status: 'active', assetId: 'APT1', numOfGuests: 2, agency: 'direct' },
      { id: '2', name: 'John D', tel: '1234', email: 'john@test.com', startDate: '15/07/2026', endDate: '16/07/2026', status: 'active', assetId: 'APT1', numOfGuests: 1, agency: 'direct' },
    ]);
    fetchResources.mockResolvedValue([{ id: 'APT1', type: 'rooms', name: 'APT 1', active: true, climateFeePerNight: 0 }]);
    fetchAvailabilitySettings.mockResolvedValue({ rooms: true });
    fetchCustomerTypes.mockResolvedValue([]);
    fetchBookingAgencies.mockResolvedValue([{ id: 'direct', name: 'Direct', active: true, displayOrder: 1 }]);
    fetchGuestCountOptions.mockResolvedValue([{ id: 'g1', value: 1, active: true, displayOrder: 1 }, { id: 'g2', value: 2, active: true, displayOrder: 2 }]);
    fetchMe.mockResolvedValue({ username: 'admin', role: 'ADMIN' });
  });

  it('filters timelines by name/phone/email and shows match count', async () => {
    const user = userEvent.setup();
    render(<BookingPage />);

    await screen.findByTestId('timeline-bookable');
    expect(screen.getByTestId('timeline-bookable')).toHaveTextContent('Maria K,John D');

    await user.type(screen.getByLabelText('Search in list'), '6977');
    expect(screen.getByTestId('timeline-bookable')).toHaveTextContent('Maria K');
    expect(screen.getByTestId('timeline-bookable')).not.toHaveTextContent('John D');
    expect(screen.getByText('1/1 found')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    await waitFor(() => {
      expect(screen.getByTestId('timeline-bookable')).toHaveTextContent('Maria K,John D');
    });
  });
});
