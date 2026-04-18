import { Router, Response } from 'express';
import Group from '../models/Group';
import User from '../models/User';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import mongoose from 'mongoose';

const router = Router();
router.use(authMiddleware);

// GET /api/groups — my groups
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const groups = await Group.find({ 'members.userId': req.userId })
      .populate('members.userId', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(groups);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups — create group
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, emoji, currency } = req.body;

    if (!name) {
      res.status(400).json({ error: 'name is required' });
      return;
    }

    const group = await Group.create({
      name,
      description,
      emoji: emoji || '💰',
      currency: currency || 'EUR',
      createdBy: req.userId,
      members: [{ userId: req.userId, role: 'admin', status: 'active' as const, joinedAt: new Date() }],
    });

    await group.populate('members.userId', 'name email');
    res.status(201).json(group);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:id — group details
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const group = await Group.findOne({
      _id: req.params.id,
      'members.userId': req.userId,
    })
      .populate('members.userId', 'name email')
      .populate('createdBy', 'name email');

    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    res.json(group);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/groups/:id — update group
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const group = await Group.findOne({
      _id: req.params.id,
      'members': { $elemMatch: { userId: req.userId, role: 'admin' } },
    });

    if (!group) {
      res.status(404).json({ error: 'Group not found or not admin' });
      return;
    }

    const { name, description, emoji, currency } = req.body;
    if (name) group.name = name;
    if (description !== undefined) group.description = description;
    if (emoji) group.emoji = emoji;
    if (currency) group.currency = currency;

    await group.save();
    res.json(group);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:id/invite — invite by email
router.post('/:id/invite', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ error: 'email is required' });
      return;
    }

    const group = await Group.findOne({
      _id: req.params.id,
      'members.userId': req.userId,
    });

    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const userToInvite = await User.findOne({ email });
    if (!userToInvite) {
      res.status(404).json({ error: 'No user found with this email' });
      return;
    }

    const alreadyMember = group.members.some(
      (m) => m.userId.toString() === String(userToInvite._id)
    );
    if (alreadyMember) {
      res.status(409).json({ error: 'User is already a member' });
      return;
    }

    group.members.push({
      userId: userToInvite._id as mongoose.Types.ObjectId,
      role: 'member',
      status: 'active' as const,
      joinedAt: new Date(),
    });

    await group.save();
    await group.populate('members.userId', 'name email');
    res.json(group);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:id/members/pending — add pending member (admin only) — MUST be before /:id
router.post('/:id/members/pending', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const group = await Group.findOne({
      _id: req.params.id,
      members: { $elemMatch: { userId: req.userId, role: 'admin' } },
    });

    if (!group) {
      res.status(404).json({ error: 'Group not found or not admin' });
      return;
    }

    const { displayName } = req.body;
    if (!displayName || !String(displayName).trim()) {
      res.status(400).json({ error: 'displayName is required' });
      return;
    }

    const name = String(displayName).trim();

    const duplicate = (group.members as any[]).some(
      (m: any) => m.displayName?.toLowerCase?.() === name.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: 'A member with this name already exists (pending or active)' });
      return;
    }

    group.members.push({
      userId: null as any,
      displayName: name,
      role: 'member',
      status: 'pending' as const,
      joinedAt: new Date(),
    });
    await group.save();

    const added = (group.members as any[])[(group.members as any[]).length - 1];
    await group.populate('members.userId', 'name email');
    res.status(201).json({ message: 'Pending member added', member: added, group });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/groups/:id/members/:memberId — remove pending member
router.delete('/:id/members/:memberId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const group = await Group.findOne({
      _id: req.params.id,
      members: { $elemMatch: { userId: req.userId, role: 'admin' } },
    });

    if (!group) {
      res.status(404).json({ error: 'Group not found or not admin' });
      return;
    }

    const member = (group.members as any[]).find(
      (m: any) => m._id?.toString() === req.params.memberId
    );
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }
    if (member.status !== 'pending') {
      res.status(400).json({ error: 'Can only remove pending members' });
      return;
    }

    group.members = (group.members as any[]).filter(
      (m: any) => m._id?.toString() !== req.params.memberId
    );
    await group.save();
    await group.populate('members.userId', 'name email');
    res.json({ message: 'Pending member removed', group });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/groups/:id/leave — leave group
router.delete('/:id/leave', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const group = await Group.findOne({
      _id: req.params.id,
      'members.userId': req.userId,
    });

    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    group.members = group.members.filter((m: any) => {
      const uid = m.userId?.toString?.();
      return uid !== req.userId;
    });

    await group.save();
    res.json({ message: 'Left group successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
