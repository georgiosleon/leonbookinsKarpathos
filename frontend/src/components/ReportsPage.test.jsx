import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsPage } from './ReportsPage.jsx';
import { fetchStrDeclarationReport } from '../bookingApi.js';

const fetchCurrentUser = vi.fn();

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: fetchCurrentUser(), loading: false }),
}));

vi.mock('../bookingApi.js', () => ({
  fetchBookings: vi.fn().mockResolvedValue([]),
  fetchResources: vi.fn().mockResolvedValue([]),
  fetchCustomerTypes: vi.fn().mockResolvedValue([]),
  fetchBookingAgencies: vi.fn().mockResolvedValue([]),
  fetchProfitReport: vi.fn().mockResolvedValue({ rows: [], grossRent: 0, commission: 0, climateFeePassThrough: 0, ownerExpenses: 0, netBeforeOwnerTax: 0 }),
  fetchStrDeclarationReport: vi.fn().mockResolvedValue({ rows: [], dueDate: '', totalGrossRent: 0 }),
  fetchClimateFeeReport: vi.fn().mockResolvedValue({ rows: [], dueDate: '', nightsInMonth: 0, totalFee: 0 }),
  downloadReportPdf: vi.fn().mockResolvedValue(undefined),
  bookingPdfUrl: vi.fn(),
  logout: vi.fn(),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
}));

const t = (key, values) => key.replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? '');
vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ language: 'en', locale: 'en-GB', t }),
  formatMoney: (v) => String(v),
}));

vi.mock('./LanguageSelector.jsx', () => ({ LanguageSelector: () => <div /> }));
vi.mock('./AppSupportActions.jsx', () => ({ AppSupportActions: () => <div /> }));
vi.mock('./ThemeSelector.jsx', () => ({ ThemeSelector: () => <div /> }));

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows access denied for guest role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'GUEST', username: 'guest' });
    render(<ReportsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });

  it('shows access denied for operator role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'OPERATOR', username: 'operator' });
    render(<ReportsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });

  it('loads the profit panel for admins', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));
    expect(await screen.findByRole('heading', { name: 'Profit summary' })).toBeInTheDocument();
  });

  it('does not send cleared financial filters to the API', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));
    await screen.findByRole('heading', { name: 'Profit summary' });

    fireEvent.change(screen.getByLabelText('Profit from'), { target: { value: '' } });

    expect(await screen.findByText('Select a period.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Profit summary' })).not.toBeInTheDocument();
  });

  it('keeps the climate panel when the STR report fails', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    fetchStrDeclarationReport.mockRejectedValueOnce(new Error('STR unavailable'));
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compliance reports' }));

    expect(await screen.findByRole('heading', { name: 'Climate resilience fee (monthly)' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('STR unavailable');
  });
});
