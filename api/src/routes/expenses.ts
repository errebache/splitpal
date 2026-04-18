import { Router, Response } from 'express';
import Expense from '../models/Expense';
import Group from '../models/Group';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { enrichParticipantsWithMemberRef } from '../utils/expenseEnricher';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

async function isMember(groupId: string, userId: string): Promise<boolean> {
  const group = await Group.findOne({ _id: groupId, 'members.userId': userId });
  return !!group;
}

function populateExpense(query: any) {
  return query
    .populate('paidBy', 'name email')
    .populate('participants.userId', 'name email')
    .populate('createdBy', 'name');
}

// GET /api/groups/:groupId/expenses
// Query params: ?showArchived=true, ?search=, ?category=, ?from=, ?to=
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!(await isMember(req.params.groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member of this group' });
      return;
    }

    const { showArchived, search, category, from, to } = req.query;

    const filter: Record<string, any> = { groupId: req.params.groupId };

    if (showArchived !== 'true') {
      filter.archived = false;
    }
    if (category) {
      filter.category = category;
    }
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from as string);
      if (to) filter.date.$lte = new Date(to as string);
    }

    let query = Expense.find(filter).sort({ date: -1 });
    let expenses = await populateExpense(query);

    for (let i = 0; i < expenses.length; i++) {
      expenses[i] = await enrichParticipantsWithMemberRef(expenses[i], req.params.groupId);
    }

    // Client-side search is preferred, but we also support server-side search
    if (search) {
      const q = (search as string).toLowerCase();
      const filtered = expenses.filter((e: any) =>
        e.title?.toLowerCase().includes(q) ||
        e.notes?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q) ||
        e.paidBy?.name?.toLowerCase().includes(q)
      );
      res.json(filtered);
      return;
    }

    res.json(expenses);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:groupId/expenses/:eid
router.get('/:eid', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!(await isMember(req.params.groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member of this group' });
      return;
    }

    const expense = await populateExpense(
      Expense.findOne({ _id: req.params.eid, groupId: req.params.groupId })
    );

    if (!expense) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    const enriched = await enrichParticipantsWithMemberRef(expense, req.params.groupId);
    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:groupId/expenses
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;

    if (!(await isMember(groupId, req.userId!))) {
      res.status(403).json({ error: 'Not a member of this group' });
      return;
    }

    const { title, amount, paidBy, participants, category, notes, date, splitMode } = req.body;

    if (!title || !amount || !paidBy || !participants?.length) {
      res.status(400).json({ error: 'title, amount, paidBy and participants are required' });
      return;
    }

    const group = await Group.findById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const memberIds = new Set((group.members as any[]).map((m: any) => m._id?.toString()));
    for (const p of participants) {
      if (p.memberRef && !memberIds.has(p.memberRef.toString())) {
        res.status(400).json({ error: `Participant memberRef ${p.memberRef} not in group` });
        return;
      }
    }

    let computedParticipants = participants;
    if (splitMode === 'equal') {
      const share = Math.round((amount / participants.length) * 100) / 100;
      computedParticipants = participants.map((p: any) => ({
        userId: p.userId || null,
        memberRef: p.memberRef || null,
        share,
      }));
    } else {
      computedParticipants = participants.map((p: any) => ({
        userId: p.userId || null,
        memberRef: p.memberRef || null,
        share: p.share,
      }));
    }

    const expense = await Expense.create({
      groupId,
      title,
      amount,
      currency: group.currency,
      paidBy,
      participants: computedParticipants,
      category: category || 'other',
      notes: notes || undefined,
      date: date ? new Date(date) : new Date(),
      createdBy: req.userId,
    });

    await expense.populate('paidBy', 'name email');
    await expense.populate('participants.userId', 'name email');
    await expense.populate('createdBy', 'name');

    const enriched = await enrichParticipantsWithMemberRef(expense, groupId);
    res.status(201).json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/groups/:groupId/expenses/:eid/archive — toggle archived
router.put('/:eid/archive', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const expense = await Expense.findOne({
      _id: req.params.eid,
      groupId: req.params.groupId,
    });

    if (!expense) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    expense.archived = !expense.archived;
    await expense.save();
    await expense.populate('paidBy', 'name email');
    await expense.populate('participants.userId', 'name email');
    await expense.populate('createdBy', 'name');

    const enriched = await enrichParticipantsWithMemberRef(expense, req.params.groupId);
    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/groups/:groupId/expenses/:eid
router.put('/:eid', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const expense = await Expense.findOne({
      _id: req.params.eid,
      groupId: req.params.groupId,
    });

    if (!expense) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    const { title, amount, paidBy, participants, category, notes, date, splitMode } = req.body;

    if (title) expense.title = title;
    if (amount) expense.amount = amount;
    if (paidBy) expense.paidBy = paidBy;
    if (category) expense.category = category;
    if (notes !== undefined) expense.notes = notes;
    if (date) expense.date = new Date(date);

    if (participants?.length) {
      const group = await Group.findById(req.params.groupId);
      if (group) {
        const memberIds = new Set((group.members as any[]).map((m: any) => m._id?.toString()));
        for (const p of participants) {
          if (p.memberRef && !memberIds.has(p.memberRef.toString())) {
            res.status(400).json({ error: `Participant memberRef ${p.memberRef} not in group` });
            return;
          }
        }
      }
      if (splitMode === 'equal') {
        const share = Math.round((expense.amount / participants.length) * 100) / 100;
        expense.participants = participants.map((p: any) => ({
          userId: p.userId || null,
          memberRef: p.memberRef || null,
          share,
        }));
      } else {
        expense.participants = participants.map((p: any) => ({
          userId: p.userId || null,
          memberRef: p.memberRef || null,
          share: p.share,
        }));
      }
    }

    await expense.save();
    await expense.populate('paidBy', 'name email');
    await expense.populate('participants.userId', 'name email');
    await expense.populate('createdBy', 'name');

    const enriched = await enrichParticipantsWithMemberRef(expense, req.params.groupId);
    res.json(enriched);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/groups/:groupId/expenses/:eid
router.delete('/:eid', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const expense = await Expense.findOneAndDelete({
      _id: req.params.eid,
      groupId: req.params.groupId,
    });

    if (!expense) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    res.json({ message: 'Expense deleted' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
