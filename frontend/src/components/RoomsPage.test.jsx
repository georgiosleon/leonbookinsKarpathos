import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomsPage } from './RoomsPage.jsx';

const fetchCurrentUser = vi.fn();

vi.mock('../useCurrentUser.js', () => ({
  useCurrentUser: () => ({ currentUser: fetchCurrentUser(), loading: false }),
}));

vi.mock('../bookingApi.js', () => ({
  fetchResources: vi.fn().mockResolvedValue([]),
  createResource: vi.fn(),
  logout: vi.fn(),
  isAuthRedirectError: (error) => error?.name === 'AuthRedirectError',
}));

vi.mock('../i18n.jsx', () => ({
  useLanguage: () => ({ language: 'en', locale: 'en-GB', t: (key, values) => key.replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? '') }),
}));

vi.mock('./LanguageSelector.jsx', () => ({ LanguageSelector: () => <div /> }));
vi.mock('./AppSupportActions.jsx', () => ({ AppSupportActions: () => <div /> }));
vi.mock('./FeedbackDialog.jsx', () => ({ FeedbackDialog: () => null }));

describe('RoomsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows access denied for non-admin role', async () => {
    fetchCurrentUser.mockReturnValue({ role: 'OPERATOR', username: 'operator' });
    render(<RoomsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to perform this action.');
  });
});
