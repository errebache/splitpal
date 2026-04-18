import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock next-auth
jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signOut: jest.fn(),
  signIn: jest.fn(),
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// Mock next/link
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

const mockProfile = {
  _id: 'user1',
  name: 'Alice',
  email: 'alice@test.com',
  nickname: 'Ali',
  googleId: null,
  preferences: { language: 'en', darkMode: false, notifications: true },
};

import { useSession } from 'next-auth/react';
import ProfilePage from '@/app/(app)/profile/page';

describe('ProfilePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      data: { accessToken: 'test-token', user: { name: 'Alice', email: 'alice@test.com' } },
      status: 'authenticated',
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => mockProfile,
    });
  });

  it('shows loading state initially', () => {
    // Make fetch never resolve during this test
    global.fetch = jest.fn().mockReturnValue(new Promise(() => {}));
    render(<ProfilePage />);
    expect(screen.getByText(/loading profile/i)).toBeInTheDocument();
  });

  it('renders name and email after data loads', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Alice')).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue('alice@test.com')).toBeInTheDocument();
  });

  it('renders nickname field pre-filled', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Ali')).toBeInTheDocument();
    });
  });

  it('shows "Save changes" button', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });
  });

  it('shows change password section for non-OAuth accounts', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByText(/change password/i)).toBeInTheDocument();
    });
  });

  it('hides change password section for Google OAuth accounts', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ...mockProfile, googleId: 'google-id-123' }),
    });

    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.queryByText(/change password/i)).not.toBeInTheDocument();
    });
  });

  it('calls PUT /api/profile when save is clicked', async () => {
    const putMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ...mockProfile, name: 'Alice Updated' }),
    });
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => mockProfile }) // initial GET
      .mockResolvedValueOnce({ ok: true, json: putMock }); // PUT

    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Alice')).toBeInTheDocument();
    });

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      const calls = (global.fetch as jest.Mock).mock.calls;
      const putCall = calls.find((c) => c[1]?.method === 'PUT');
      expect(putCall).toBeDefined();
    });
  });

  it('shows delete account button', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete account/i })).toBeInTheDocument();
    });
  });

  it('shows delete confirmation modal when delete is clicked', async () => {
    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete account/i })).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /delete account/i }));

    expect(screen.getByText(/this cannot be undone/i)).toBeInTheDocument();
  });
});
