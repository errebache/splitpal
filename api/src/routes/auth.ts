import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User';
import Invitation from '../models/Invitation';
import Group from '../models/Group';
import Expense from '../models/Expense';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

function signToken(userId: string): string {
  return jwt.sign({ userId }, process.env.JWT_SECRET || '', { expiresIn: '7d' });
}

// POST /api/auth/register — optionally with inviteToken + pendingMemberId to claim
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, inviteToken, pendingMemberId } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ error: 'name, email and password are required' });
      return;
    }

    const existing = await User.findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'Email already in use' });
      return;
    }

    let invitation: any = null;
    if (inviteToken) {
      invitation = await Invitation.findOne({ token: inviteToken });
      if (!invitation) {
        res.status(400).json({ error: 'Invalid invitation token' });
        return;
      }
      if (invitation.status !== 'pending') {
        res.status(410).json({ error: `Invitation is ${invitation.status}` });
        return;
      }
      if (invitation.expiresAt < new Date()) {
        invitation.status = 'expired';
        await invitation.save();
        res.status(410).json({ error: 'Invitation has expired' });
        return;
      }
      if (pendingMemberId) {
        const group = await Group.findById(invitation.groupId);
        if (!group) {
          res.status(400).json({ error: 'Group not found' });
          return;
        }
        const pm = (group.members as any[]).find((m: any) => m._id?.toString() === pendingMemberId);
        if (!pm) {
          res.status(400).json({ error: 'Pending member not found in this group' });
          return;
        }
        if (pm.status !== 'pending' || pm.userId) {
          res.status(400).json({ error: 'Member is not pending or already claimed' });
          return;
        }
      }
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });

    if (invitation && pendingMemberId) {
      const group = await Group.findById(invitation.groupId);
      if (group) {
        const pm = (group.members as any[]).find((m: any) => m._id?.toString() === pendingMemberId);
        if (pm && pm.status === 'pending' && !pm.userId) {
          const memberOid = pm._id;
          pm.userId = user._id as mongoose.Types.ObjectId;
          pm.status = 'active' as const;
          await group.save();

          await Expense.updateMany(
            { groupId: group._id, 'participants.memberRef': memberOid },
            {
              $set: { 'participants.$[elem].userId': user._id },
              $unset: { 'participants.$[elem].memberRef': '' },
            },
            { arrayFilters: [{ 'elem.memberRef': memberOid }] }
          );
        }
        invitation.status = 'accepted';
        await invitation.save();
      }
    }

    const token = signToken(String(user._id));

    const payload: any = { token, user: { _id: user._id, name: user.name, email: user.email } };
    if (invitation && pendingMemberId) {
      payload.groupId = String(invitation.groupId);
    }
    res.status(201).json(payload);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'email and password are required' });
      return;
    }

    const user = await User.findOne({ email });
    if (!user || !user.password) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = signToken(String(user._id));

    res.json({
      token,
      user: { _id: user._id, name: user.name, email: user.email },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
