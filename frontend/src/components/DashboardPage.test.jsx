import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage.jsx';
import { fetchBookings, fetchResources, updateRoomHousekeeping } from '../bookingApi.js';

vi.mock('../bookingApi.js', () => ({
  fetchBookings: vi.fn(),
  fetchResources: vi.fn(),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
  logout: vi.fn(),
  updateRoomHousekeeping: vi.fn(),
}));

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: { role: 'ADMIN', username: 'admin' }, loading: false }),
}));

vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ locale: 'en-GB', t: (key, values) => key.replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? '') }),
  formatMoney: (v) => String(v),
}));

vi.mock('./AppHeader.jsx', () => ({
  AppHeader: () => <div />,
}));

function todayDdMmYyyy() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const today = todayDdMmYyyy();
    fetchBookings.mockResolvedValue([
      { id: 'b1', roomId: 'r1', status: 'active', startDate: '01/01/2026', endDate: today, name: 'Guest', balance: 0, received: 0 },
    ]);
    fetchResources.mockResolvedValue([
      { id: 'r1', type: 'rooms', name: 'APT 1', active: true, displayOrder: 1, housekeepingStatus: 'DIRTY' },
    ]);
  });

  it('changes housekeeping status via action buttons', async () => {
    updateRoomHousekeeping.mockResolvedValue({
      id: 'r1', type: 'rooms', name: 'APT 1', active: true, displayOrder: 1, housekeepingStatus: 'CLEAN',
    });

    render(<DashboardPage />);

    expect((await screen.findAllByText('APT 1')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: '✅ Clean' }));

    await waitFor(() => expect(updateRoomHousekeeping).toHaveBeenCalledWith('r1', 'CLEAN'));
    expect(await screen.findByRole('status')).toHaveTextContent('Housekeeping status updated for APT 1.');
  });
});
