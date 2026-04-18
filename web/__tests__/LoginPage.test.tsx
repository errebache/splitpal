import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock next-auth
jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: jest.fn(() => ({ data: null, status: 'unauthenticated' })),
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

import LoginPage from '@/app/(auth)/login/page';
import { signIn } from 'next-auth/react';

describe('LoginPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders email and password fields', () => {
    render(<LoginPage />);
    expect(screen.getByPlaceholderText(/alice@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
  });

  it('renders sign in button', () => {
    render(<LoginPage />);
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('calls signIn with credentials on submit', async () => {
    (signIn as jest.Mock).mockResolvedValue({ error: null });
    render(<LoginPage />);

    await userEvent.type(screen.getByPlaceholderText(/alice@example.com/i), 'alice@test.com');
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'password123');
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith('credentials', expect.objectContaining({
        email: 'alice@test.com',
        password: 'password123',
        redirect: false,
      }));
    });
  });

  it('shows error message on failed login', async () => {
    (signIn as jest.Mock).mockResolvedValue({ error: 'CredentialsSignin' });
    render(<LoginPage />);

    await userEvent.type(screen.getByPlaceholderText(/alice@example.com/i), 'wrong@test.com');
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'wrongpass');
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
    });
  });

  it('has a link to register page', () => {
    render(<LoginPage />);
    expect(screen.getByRole('link', { name: /register/i })).toHaveAttribute('href', '/register');
  });
});
