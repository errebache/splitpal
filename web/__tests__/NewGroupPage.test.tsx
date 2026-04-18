import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(() => ({
    data: { user: { name: 'Alice', email: 'alice@test.com' }, accessToken: 'tok' },
    status: 'authenticated',
  })),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

global.fetch = jest.fn();

import NewGroupPage from '@/app/(app)/groups/new/page';

describe('NewGroupPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders group name input and currencies', () => {
    render(<NewGroupPage />);
    expect(screen.getByPlaceholderText(/Weekend trip/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('shows emoji picker', () => {
    render(<NewGroupPage />);
    expect(screen.getByText('✈️')).toBeInTheDocument();
    expect(screen.getByText('🍕')).toBeInTheDocument();
  });

  it('calls API on submit', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ _id: 'grp1', name: 'Trip' }),
    });

    render(<NewGroupPage />);
    await userEvent.type(screen.getByPlaceholderText(/Weekend trip/i), 'My Trip');
    fireEvent.click(screen.getByRole('button', { name: /create group/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/groups'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('shows error on API failure', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Server error' }),
    });

    render(<NewGroupPage />);
    await userEvent.type(screen.getByPlaceholderText(/Weekend trip/i), 'Fail Trip');
    fireEvent.click(screen.getByRole('button', { name: /create group/i }));

    await waitFor(() => {
      expect(screen.getByText(/server error/i)).toBeInTheDocument();
    });
  });
});
