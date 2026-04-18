import { Router, Response } from 'express';
import Expense from '../models/Expense';
import Settlement from '../models/Settlement';
import Group from '../models/Group';
import { calculateBalances, minimizeTransactions } from '../utils/splitCalculator';
import { enrichParticipantsWithMemberRef } from '../utils/expenseEnricher';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

async function isMember(groupId: string, userId: string): Promise<boolean> {
  const group = await Group.findOne({ _id: groupId, 'members.userId': userId });
  return !!group;
}

// GET /api/groups/:groupId/stats
router.get('/stats', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    if (!(await isMember(groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member' });
      return;
    }

    const group = await Group.findById(groupId).populate('members.userId', 'name');
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    // Only count non-archived expenses for stats
    const expenses = await Expense.find({ groupId, archived: false })
      .populate('paidBy', 'name')
      .populate('participants.userId', 'name');

    // --- Basic stats ---
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const expenseCount = expenses.length;
    const averageExpense = expenseCount > 0 ? totalSpent / expenseCount : 0;

    // --- By category ---
    const categoryMap: Record<string, { total: number; count: number }> = {};
    for (const e of expenses) {
      const cat = e.category || 'other';
      if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
      categoryMap[cat].total += e.amount;
      categoryMap[cat].count += 1;
    }
    const byCategory = Object.entries(categoryMap)
      .map(([category, data]) => ({
        category,
        total: Math.round(data.total * 100) / 100,
        count: data.count,
      }))
      .sort((a, b) => b.total - a.total);

    // --- By member ---
    const memberMap: Record<string, { userId: string; name: string; totalPaid: number; totalOwed: number }> = {};
    for (const m of group.members) {
      const userId = (m.userId as any)._id.toString();
      const name = (m.userId as any).name;
      memberMap[userId] = { userId, name, totalPaid: 0, totalOwed: 0 };
    }

    for (const e of expenses) {
      const paidById = (e.paidBy as any)?._id?.toString() ?? (e.paidBy as any)?.toString();
      if (paidById && memberMap[paidById]) {
        memberMap[paidById].totalPaid += e.amount;
      }
      for (const p of e.participants) {
        const participantId = (p.userId as any)?._id?.toString() ?? (p.userId as any)?.toString();
        if (participantId && memberMap[participantId]) {
          memberMap[participantId].totalOwed += p.share;
        }
      }
    }

    const byMember = Object.values(memberMap).map((m) => ({
      userId: m.userId,
      name: m.name,
      totalPaid: Math.round(m.totalPaid * 100) / 100,
      totalOwed: Math.round(m.totalOwed * 100) / 100,
      balance: Math.round((m.totalPaid - m.totalOwed) * 100) / 100,
    }));

    // --- Top spender ---
    const topSpender = byMember.reduce<{ userId: string; name: string; amount: number } | null>(
      (top, m) => (m.totalPaid > (top?.amount ?? -1) ? { userId: m.userId, name: m.name, amount: m.totalPaid } : top),
      null
    );

    // --- By month (last 6 months) ---
    const now = new Date();
    const byMonth: { month: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
      const total = expenses
        .filter((e) => {
          const ed = new Date(e.date);
          return ed.getFullYear() === year && ed.getMonth() === month;
        })
        .reduce((sum, e) => sum + e.amount, 0);
      byMonth.push({ month: label, total: Math.round(total * 100) / 100 });
    }

    res.json({
      totalSpent: Math.round(totalSpent * 100) / 100,
      expenseCount,
      averageExpense: Math.round(averageExpense * 100) / 100,
      byCategory,
      byMember,
      byMonth,
      topSpender,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:groupId/balances
router.get('/balances', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    if (!(await isMember(groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member' });
      return;
    }

    let expenses = await Expense.find({ groupId })
      .populate('paidBy', 'name')
      .populate('participants.userId', 'name');

    expenses = await Promise.all(expenses.map((e) => enrichParticipantsWithMemberRef(e, groupId)));
    const balances = calculateBalances(expenses);
    res.json(balances);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:groupId/transactions
router.get('/transactions', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    if (!(await isMember(groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member' });
      return;
    }

    let expenses = await Expense.find({ groupId })
      .populate('paidBy', 'name')
      .populate('participants.userId', 'name');

    expenses = await Promise.all(expenses.map((e) => enrichParticipantsWithMemberRef(e, groupId)));
    const balances = calculateBalances(expenses);
    const transactions = minimizeTransactions(balances);
    res.json(transactions);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:groupId/settlements — mark a debt as paid
router.post('/settlements', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    const { from, to, amount } = req.body;

    if (!from || !to || !amount) {
      res.status(400).json({ error: 'from, to and amount are required' });
      return;
    }

    const settlement = await Settlement.create({
      groupId,
      from,
      to,
      amount,
      settled: true,
      settledAt: new Date(),
    });

    res.status(201).json(settlement);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:groupId/settlements — history
router.get('/settlements', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const settlements = await Settlement.find({ groupId: req.params.groupId })
      .populate('from', 'name email')
      .populate('to', 'name email')
      .sort({ createdAt: -1 });

    res.json(settlements);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
