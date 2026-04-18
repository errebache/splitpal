import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

global.fetch = jest.fn();

import RegisterPage from '@/app/(auth)/register/page';

describe('RegisterPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders name, email and password fields', () => {
    render(<RegisterPage />);
    expect(screen.getByPlaceholderText(/Alice/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/alice@example.com/i)).toBeInTheDocument();
  });

  it('renders create account button', () => {
    render(<RegisterPage />);
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('submits registration form and calls API', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'tok', user: { _id: '1', name: 'Alice', email: 'alice@test.com' } }),
    });

    render(<RegisterPage />);
    await userEvent.type(screen.getByPlaceholderText(/Alice/), 'Alice');
    await userEvent.type(screen.getByPlaceholderText(/alice@example.com/i), 'alice@test.com');
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'password123');
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/register'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('shows error on duplicate email', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Email already in use' }),
    });

    render(<RegisterPage />);
    await userEvent.type(screen.getByPlaceholderText(/Alice/), 'Alice');
    await userEvent.type(screen.getByPlaceholderText(/alice@example.com/i), 'alice@test.com');
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'password123');
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/email already in use/i)).toBeInTheDocument();
    });
  });
});
