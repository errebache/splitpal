export interface Balance {
  userId: string;
  name: string;
  netAmount: number; // positive = owed money, negative = owes money
  isUser?: boolean; // false = pending member, cannot settle
}

export interface Transaction {
  from: string;
  fromName: string;
  to: string;
  toName: string;
  amount: number;
  fromIsUser?: boolean;
  toIsUser?: boolean;
}

export function calculateBalances(expenses: any[]): Balance[] {
  const balanceMap: Record<string, { name: string; net: number; isUser: boolean }> = {};
  const setAsUser = (id: string, name: string, net: number) => {
    if (!balanceMap[id]) balanceMap[id] = { name, net: 0, isUser: true };
    balanceMap[id].net += net;
    balanceMap[id].isUser = true;
  };
  const setAsPending = (id: string, name: string, net: number) => {
    if (!balanceMap[id]) balanceMap[id] = { name, net: 0, isUser: false };
    balanceMap[id].net += net;
  };

  for (const expense of expenses) {
    const paidById = expense.paidBy?._id?.toString() || expense.paidBy?.toString() || '';
    const paidByName = expense.paidBy?.name || '';
    if (paidById) setAsUser(paidById, paidByName, expense.amount);

    for (const p of expense.participants) {
      const uid = (p.userId?._id ?? p.userId ?? p.memberRef?._id ?? p.memberRef)?.toString() || '';
      const uname = (typeof p.userId === 'object' && p.userId?.name) || p.displayName || '';
      if (!uid) continue;
      const isPending = p.memberRef != null;
      if (isPending) setAsPending(uid, uname, -p.share);
      else setAsUser(uid, uname, -p.share);
    }
  }

  return Object.entries(balanceMap).map(([userId, { name, net, isUser }]) => ({
    userId,
    name,
    netAmount: Math.round(net * 100) / 100,
    isUser,
  }));
}

export function minimizeTransactions(balances: Balance[]): Transaction[] {
  const transactions: Transaction[] = [];

  // Separate into creditors (net > 0) and debtors (net < 0)
  const creditors = balances
    .filter((b) => b.netAmount > 0.001)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.netAmount - a.netAmount);

  const debtors = balances
    .filter((b) => b.netAmount < -0.001)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.netAmount - b.netAmount);

  let i = 0; // creditor index
  let j = 0; // debtor index

  while (i < creditors.length && j < debtors.length) {
    const credit = creditors[i];
    const debt = debtors[j];

    const amount = Math.min(credit.netAmount, Math.abs(debt.netAmount));
    amount > 0.001 &&
      transactions.push({
        from: debt.userId,
        fromName: debt.name,
        to: credit.userId,
        toName: credit.name,
        amount: Math.round(amount * 100) / 100,
        fromIsUser: debt.isUser !== false,
        toIsUser: credit.isUser !== false,
      });

    credit.netAmount -= amount;
    debt.netAmount += amount;

    if (credit.netAmount < 0.001) i++;
    if (Math.abs(debt.netAmount) < 0.001) j++;
  }

  return transactions;
}
