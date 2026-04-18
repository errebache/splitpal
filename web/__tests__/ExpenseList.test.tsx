import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock next/link
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import ExpenseList from '@/app/(app)/groups/[id]/ExpenseList';

const TODAY = new Date().toISOString();

const mockExpenses = [
  {
    _id: 'exp1',
    title: 'Restaurant dinner',
    amount: 60,
    currency: 'EUR',
    category: 'food',
    date: TODAY,
    archived: false,
    notes: 'Nice italian place',
    paidBy: { _id: 'user1', name: 'Alice' },
    participants: [
      { userId: { _id: 'user1' }, share: 30 },
      { userId: { _id: 'user2' }, share: 30 },
    ],
  },
  {
    _id: 'exp2',
    title: 'Train ticket',
    amount: 25,
    currency: 'EUR',
    category: 'transport',
    date: TODAY,
    archived: false,
    notes: '',
    paidBy: { _id: 'user2', name: 'Bob' },
    participants: [{ userId: { _id: 'user1' }, share: 25 }],
  },
  {
    _id: 'exp3',
    title: 'Old hotel',
    amount: 100,
    currency: 'EUR',
    category: 'lodging',
    date: TODAY,
    archived: true,
    notes: '',
    paidBy: { _id: 'user1', name: 'Alice' },
    participants: [],
  },
];

const defaultProps = {
  groupId: 'group1',
  token: 'test-token',
  currency: 'EUR',
  currentUserId: 'user1',
};

describe('ExpenseList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => mockExpenses,
    });
  });

  it('shows loading text initially', () => {
    global.fetch = jest.fn().mockReturnValue(new Promise(() => {}));
    render(<ExpenseList {...defaultProps} />);
    expect(screen.getByText(/loading expenses/i)).toBeInTheDocument();
  });

  it('renders expense titles after fetch', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    });
    expect(screen.getByText('Train ticket')).toBeInTheDocument();
  });

  it('hides archived expenses by default', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    });

    expect(screen.queryByText('Old hotel')).not.toBeInTheDocument();
  });

  it('renders search bar input', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument();
    });
  });

  it('filters expenses by title search', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByPlaceholderText(/search/i), 'dinner');

    expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    expect(screen.queryByText('Train ticket')).not.toBeInTheDocument();
  });

  it('filters expenses by payer name', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Train ticket')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByPlaceholderText(/search/i), 'Bob');

    expect(screen.getByText('Train ticket')).toBeInTheDocument();
    expect(screen.queryByText('Restaurant dinner')).not.toBeInTheDocument();
  });

  it('shows "no expenses match" when search yields nothing', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByPlaceholderText(/search/i), 'zzznomatch');

    expect(screen.getByText(/no expenses match/i)).toBeInTheDocument();
  });

  it('shows archived toggle label when archived expenses exist', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText(/show archived/i)).toBeInTheDocument();
    });
  });

  it('displays archived expense when toggle is checked', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText(/show archived/i)).toBeInTheDocument();
    });

    const checkbox = screen.getByRole('checkbox');
    await userEvent.click(checkbox);

    expect(screen.getByText('Old hotel')).toBeInTheDocument();
  });

  it('shows my share for expenses where user is a participant', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Restaurant dinner')).toBeInTheDocument();
    });

    // user1 has share 30 in 'Restaurant dinner'
    expect(screen.getByText(/my share: 30.00/i)).toBeInTheDocument();
  });

  it('fetches expenses with showArchived=true param', async () => {
    render(<ExpenseList {...defaultProps} />);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('showArchived=true'),
        expect.anything()
      );
    });
  });
});
