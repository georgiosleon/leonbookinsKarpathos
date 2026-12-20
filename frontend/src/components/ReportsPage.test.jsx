import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsPage } from './ReportsPage.jsx';
import {
  downloadReportPdf,
  fetchClimateFeeReport,
  fetchProfitReport,
  fetchStrDeclarationReport,
} from '../bookingApi.js';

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
  fetchStrDeclarationReport: vi.fn().mockResolvedValue({ rows: [], dueDate: '2026-02-20', totalGrossRent: 0 }),
  fetchClimateFeeReport: vi.fn().mockResolvedValue({ rows: [], dueDate: '2026-02-28', nightsInMonth: 0, totalFee: 0 }),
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

  it('loads the profit panel for admins and only fetches profit data', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));

    expect(await screen.findByRole('heading', { name: 'Profit summary' })).toBeInTheDocument();
    await waitFor(() => expect(fetchProfitReport).toHaveBeenCalled());
    expect(fetchStrDeclarationReport).not.toHaveBeenCalled();
    expect(fetchClimateFeeReport).not.toHaveBeenCalled();
  });

  it('does not send cleared financial filters to the API', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));
    await screen.findByRole('heading', { name: 'Profit summary' });
    await waitFor(() => expect(fetchProfitReport).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Profit from'), { target: { value: '' } });

    expect(await screen.findByText('Select a period.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Profit summary' })).not.toBeInTheDocument();
    expect(fetchProfitReport).toHaveBeenCalledTimes(1);
  });

  it('keeps the climate panel when the STR report fails', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    fetchStrDeclarationReport.mockRejectedValueOnce(new Error('STR unavailable'));
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compliance reports' }));

    expect(await screen.findByRole('heading', { name: 'Climate resilience fee (monthly)' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('STR unavailable');
  });

  it('exports profit pdf with the selected period', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));
    await screen.findByRole('heading', { name: 'Profit summary' });

    fireEvent.change(screen.getByLabelText('Profit from'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Profit to'), { target: { value: '2026-01-31' } });
    await waitFor(() => expect(fetchProfitReport).toHaveBeenLastCalledWith('2026-01-01', '2026-01-31'));

    const exportButtons = screen.getAllByRole('button', { name: 'Export PDF' });
    fireEvent.click(exportButtons[0]);

    await waitFor(() => expect(downloadReportPdf).toHaveBeenCalledWith(
      '/api/v1/financial-reports/profit/pdf?from=2026-01-01&to=2026-01-31',
      'profit-2026-01-01-2026-01-31.pdf',
    ));
  });

  it('does not load compliance reports when month is cleared', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    render(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compliance reports' }));
    await screen.findByRole('heading', { name: 'AADE STR declarations (departure month)' });
    await waitFor(() => expect(fetchStrDeclarationReport).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(fetchClimateFeeReport).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Month (AADE / climate fee)'), { target: { value: '' } });

    expect(await screen.findByText('Select a month.')).toBeInTheDocument();
    expect(fetchStrDeclarationReport).toHaveBeenCalledTimes(1);
    expect(fetchClimateFeeReport).toHaveBeenCalledTimes(1);
  });
});
