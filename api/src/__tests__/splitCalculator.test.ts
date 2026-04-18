import { calculateBalances, minimizeTransactions } from '../utils/splitCalculator';

describe('calculateBalances', () => {
  it('returns empty array for no expenses', () => {
    expect(calculateBalances([])).toEqual([]);
  });

  it('credits payer and debits participants equally', () => {
    const expenses = [
      {
        amount: 90,
        paidBy: { _id: 'alice', name: 'Alice' },
        participants: [
          { userId: { _id: 'alice', name: 'Alice' }, share: 30 },
          { userId: { _id: 'bob', name: 'Bob' }, share: 30 },
          { userId: { _id: 'charlie', name: 'Charlie' }, share: 30 },
        ],
      },
    ];

    const balances = calculateBalances(expenses);
    const map = Object.fromEntries(balances.map((b) => [b.name, b.netAmount]));

    expect(map['Alice']).toBe(60);   // paid 90, owes 30 → net +60
    expect(map['Bob']).toBe(-30);
    expect(map['Charlie']).toBe(-30);
  });

  it('handles multiple expenses', () => {
    const expenses = [
      {
        amount: 90,
        paidBy: { _id: 'alice', name: 'Alice' },
        participants: [
          { userId: { _id: 'alice', name: 'Alice' }, share: 30 },
          { userId: { _id: 'bob', name: 'Bob' }, share: 30 },
          { userId: { _id: 'charlie', name: 'Charlie' }, share: 30 },
        ],
      },
      {
        amount: 60,
        paidBy: { _id: 'bob', name: 'Bob' },
        participants: [
          { userId: { _id: 'alice', name: 'Alice' }, share: 20 },
          { userId: { _id: 'bob', name: 'Bob' }, share: 20 },
          { userId: { _id: 'charlie', name: 'Charlie' }, share: 20 },
        ],
      },
    ];

    const balances = calculateBalances(expenses);
    const map = Object.fromEntries(balances.map((b) => [b.name, b.netAmount]));

    expect(map['Alice']).toBe(40);    // +90-30-20
    expect(map['Bob']).toBe(10);      // -30+60-20
    expect(map['Charlie']).toBe(-50); // -30-20
  });
});

describe('minimizeTransactions', () => {
  it('returns empty for balanced state', () => {
    const balances = [
      { userId: 'a', name: 'A', netAmount: 0 },
      { userId: 'b', name: 'B', netAmount: 0 },
    ];
    expect(minimizeTransactions(balances)).toEqual([]);
  });

  it('creates one transaction for two people', () => {
    const balances = [
      { userId: 'alice', name: 'Alice', netAmount: 50 },
      { userId: 'bob', name: 'Bob', netAmount: -50 },
    ];
    const txs = minimizeTransactions(balances);
    expect(txs).toHaveLength(1);
    expect(txs[0]).toMatchObject({ fromName: 'Bob', toName: 'Alice', amount: 50 });
  });

  it('minimizes 3-person scenario to 2 transactions', () => {
    const balances = [
      { userId: 'alice', name: 'Alice', netAmount: 40 },
      { userId: 'bob', name: 'Bob', netAmount: 10 },
      { userId: 'charlie', name: 'Charlie', netAmount: -50 },
    ];
    const txs = minimizeTransactions(balances);
    expect(txs).toHaveLength(2);
    const total = txs.reduce((s, t) => s + t.amount, 0);
    expect(total).toBe(50);
  });

  it('net sum of all transactions equals zero', () => {
    const balances = [
      { userId: 'a', name: 'A', netAmount: 100 },
      { userId: 'b', name: 'B', netAmount: -60 },
      { userId: 'c', name: 'C', netAmount: -40 },
    ];
    const txs = minimizeTransactions(balances);
    const paid = txs.reduce((s, t) => s + t.amount, 0);
    expect(paid).toBeCloseTo(100);
  });
});
