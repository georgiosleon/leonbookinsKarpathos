import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerTypesPage } from './CustomerTypesPage.jsx';

const fetchCurrentUser = vi.fn();
const fetchCustomerTypes = vi.fn();
const createCustomerType = vi.fn();
const updateCustomerType = vi.fn();
const deleteCustomerType = vi.fn();
const logout = vi.fn();

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: fetchCurrentUser(), loading: false }),
}));

vi.mock('../bookingApi.js', () => ({
  fetchCustomerTypes: (...args) => fetchCustomerTypes(...args),
  createCustomerType: (...args) => createCustomerType(...args),
  updateCustomerType: (...args) => updateCustomerType(...args),
  deleteCustomerType: (...args) => deleteCustomerType(...args),
  logout: (...args) => logout(...args),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
}));

const t = (key, values) => key.replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? '');
vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ language: 'en', locale: 'en-GB', t }),
  formatMoney: (v) => `€${Number(v || 0).toFixed(2)}`,
}));

vi.mock('./LanguageSelector.jsx', () => ({ LanguageSelector: () => <div /> }));
vi.mock('./AppSupportActions.jsx', () => ({ AppSupportActions: () => <div /> }));
vi.mock('./ThemeSelector.jsx', () => ({ ThemeSelector: () => <div /> }));

describe('CustomerTypesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows access denied for non-admin role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'OPERATOR', username: 'operator' });
    render(<CustomerTypesPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });

  it('creates a customer type and shows it in the list', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'ADMIN', username: 'admin' });
    fetchCustomerTypes.mockResolvedValue([]);
    createCustomerType.mockResolvedValue({ id: 'ct1', name: 'VIP', active: true, displayOrder: 1 });

    render(<CustomerTypesPage />);
    await screen.findByText('No customer types have been added.');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Customer type name *'), 'VIP');
    await user.click(screen.getByRole('button', { name: 'Add customer type' }));

    await waitFor(() => {
      expect(createCustomerType).toHaveBeenCalledWith({ name: 'VIP' });
    });
    expect(await screen.findByText('VIP')).toBeInTheDocument();
    expect(screen.getByText('Customer type added.')).toBeInTheDocument();
  });
});
