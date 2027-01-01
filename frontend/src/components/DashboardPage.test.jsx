import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage.jsx';
import { fetchBookings, updateAssetHousekeeping } from '../bookingApi.js';
import { OptionsProvider } from '../optionsContext.jsx';

vi.mock('../bookingApi.js', () => ({
  fetchBookings: vi.fn(),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
  logout: vi.fn(),
  updateAssetHousekeeping: vi.fn(),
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
      { id: 'b1', assetId: 'r1', status: 'active', startDate: '01/01/2026', endDate: today, name: 'Guest', balance: 0, received: 0 },
    ]);

  });

  it('changes housekeeping status via action buttons', async () => {
    updateAssetHousekeeping.mockResolvedValue({
      id: 'r1', type: 'rooms', name: 'APT 1', active: true, displayOrder: 1, housekeepingStatus: 'CLEAN',
    });
    const options = {
      assetTypes: [{ id: 'rooms', label: 'Room', emoji: '🏠', preventOverlap: true, housekeeping: true, statutoryReports: true, attributeFields: [] }],
      assets: [{ id: 'r1', type: 'rooms', name: 'APT 1', active: true, displayOrder: 1, housekeepingStatus: 'DIRTY' }],
      statuses: [], agencies: [], customerTypes: [], guestCounts: [], countries: [], paymentMethods: [], costCategories: [],
      passThroughNames: [], expenseCategories: [], housekeepingStatuses: [{id:'CLEAN',label:'Clean'},{id:'DIRTY',label:'Dirty'}], statutoryReports: {},
    };

    render(<OptionsProvider options={options}><DashboardPage /></OptionsProvider>);

    expect((await screen.findAllByText('APT 1')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: '✅ Clean' }));

    await waitFor(() => expect(updateAssetHousekeeping).toHaveBeenCalledWith('r1', 'CLEAN'));
    expect(await screen.findByRole('status')).toHaveTextContent('Housekeeping status updated for APT 1.');
  });
});
