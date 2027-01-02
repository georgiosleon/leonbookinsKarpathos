import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsPage } from './ReportsPage.jsx';
import {
  downloadReportPdf,
  fetchProfitReport,
  fetchStatutoryReport,
} from '../bookingApi.js';
import { OptionsProvider } from '../optionsContext.jsx';

const fetchCurrentUser = vi.fn();

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: fetchCurrentUser(), loading: false }),
}));

vi.mock('../bookingApi.js', () => ({
  fetchBookings: vi.fn().mockResolvedValue([]),
  fetchEnabledReportDefinitions: vi.fn().mockResolvedValue([]),
  fetchProfitReport: vi.fn().mockResolvedValue({ rows: [], grossRent: 0, commission: 0, climateFeePassThrough: 0, otherPassThroughs: 0, passThroughTotal: 0, ownerExpenses: 0, netBeforeOwnerTax: 0, checks: { climateFeeExpected: 0, climateFeeCollected: 0, climateFeeDifference: 0, duplicateLinkedExpenses: 0, duplicateLinkedExpensesAmount: 0 } }),
  fetchStatutoryReport: vi.fn().mockResolvedValue({ rows: [], dueDate: '2026-02-20', totalGrossRent: 0, nightsInMonth: 0, totalFee: 0 }),
  downloadReportPdf: vi.fn().mockResolvedValue(undefined),
  bookingPdfUrl: vi.fn(() => '/api/v1/booking/export/pdf?x=1'),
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

const options = {
  assetTypes: [{ id: 'rooms', label: 'Room', emoji: '🏠', preventOverlap: true, housekeeping: true, statutoryReports: true, attributeFields: [] }],
  assets: [{ id: 'r1', type: 'rooms', name: 'APT 1', active: true }],
  statuses: [{id:'active',label:'Active'}],
  agencies: [{id:'direct',label:'Direct',active:true}],
  customerTypes: [],
  guestCounts: [],
  countries: [],
  paymentMethods: [],
  costCategories: [],
  passThroughNames: [],
  expenseCategories: [],
  housekeepingStatuses: [],
  statutoryReports: { rooms: [
    { id: 'str-declarations', label: 'AADE STR declarations', jsonPath: '/api/v1/rooms/statutory/str-declarations', pdfPath: '/api/v1/rooms/statutory/str-declarations/pdf' },
    { id: 'climate-fee', label: 'Climate resilience fee', jsonPath: '/api/v1/rooms/statutory/climate-fee', pdfPath: '/api/v1/rooms/statutory/climate-fee/pdf' },
  ] },
};

function R(ui){ return render(<OptionsProvider options={options}>{ui}</OptionsProvider>); }

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows access denied for guest role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'GUEST', username: 'guest' });
    R(<ReportsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });

  it('shows access denied for operator role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'OPERATOR', username: 'operator' });
    R(<ReportsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });

  it('loads the profit panel for admins and only fetches profit data', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    R(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));

    expect(await screen.findByRole('heading', { name: 'Profit summary' })).toBeInTheDocument();
    await waitFor(() => expect(fetchProfitReport).toHaveBeenCalled());
    expect(fetchStatutoryReport).not.toHaveBeenCalled();
    expect(fetchStatutoryReport).not.toHaveBeenCalled();
  });

  it('does not send cleared financial filters to the API', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    R(<ReportsPage />);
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
    fetchStatutoryReport.mockRejectedValueOnce(new Error('STR unavailable'));
    R(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compliance reports' }));

    expect(await screen.findByRole('heading', { name: 'Climate resilience fee (monthly)' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('STR unavailable');
  });

  it('exports profit pdf with the selected period', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    R(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Profit reports' }));
    await screen.findByRole('heading', { name: 'Profit summary' });

    fireEvent.change(screen.getByLabelText('Profit from'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Profit to'), { target: { value: '2026-01-31' } });
    await waitFor(() => expect(fetchProfitReport).toHaveBeenLastCalledWith({ from: '2026-01-01', to: '2026-01-31', assetId: '', assetType: 'rooms', groupBy: 'asset' }));

    const exportButtons = screen.getAllByRole('button', { name: 'Export PDF' });
    fireEvent.click(exportButtons[0]);

    await waitFor(() => expect(downloadReportPdf).toHaveBeenCalledWith(
      '/api/v1/financial-reports/profit/pdf?from=2026-01-01&to=2026-01-31&assetType=rooms',
      'profit-2026-01-01-2026-01-31-rooms.pdf',
    ));
  });

  it('does not load compliance reports when month is cleared', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    R(<ReportsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compliance reports' }));
    await screen.findByRole('heading', { name: 'AADE STR declarations (departure month)' });
    await waitFor(() => expect(fetchStatutoryReport).toHaveBeenCalled());
    const callsBefore = fetchStatutoryReport.mock.calls.length;

    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '' } });

    expect(await screen.findByText('Select a month.')).toBeInTheDocument();
    expect(fetchStatutoryReport.mock.calls.length).toBe(callsBefore);
  });
});
