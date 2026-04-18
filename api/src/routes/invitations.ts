import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import Invitation from '../models/Invitation';
import Group from '../models/Group';
import User from '../models/User';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { sendInviteSMS } from '../utils/sms';
import mongoose from 'mongoose';

const router = Router();

// POST /api/invitations/send — send invitation by email or phone
router.post('/send', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId, email, phone, pendingMemberId } = req.body;

    if (!groupId || (!email && !phone)) {
      res.status(400).json({ error: 'groupId and either email or phone are required' });
      return;
    }

    const group = await Group.findOne({ _id: groupId, 'members.userId': req.userId });
    if (!group) {
      res.status(404).json({ error: 'Group not found or you are not a member' });
      return;
    }

    // If email provided and user already exists → direct join (legacy behavior)
    if (email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        const alreadyMember = (group.members as any[]).some(
          (m: any) => m.userId?.toString?.() === String(existingUser._id)
        );
        if (alreadyMember) {
          res.status(409).json({ error: 'User is already a member' });
          return;
        }
        group.members.push({
          userId: existingUser._id as mongoose.Types.ObjectId,
          role: 'member',
          status: 'active' as const,
          joinedAt: new Date(),
        });
        await group.save();
        res.json({ message: 'User added directly (already registered)', group });
        return;
      }
    }

    // Validate pendingMemberId if provided
    if (pendingMemberId) {
      const pm = (group.members as any[]).find((m: any) => m._id?.toString() === pendingMemberId);
      if (!pm || pm.status !== 'pending') {
        res.status(400).json({ error: 'Invalid or non-pending member' });
        return;
      }
    }

    // Create invitation token
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // +7 days

    const invitation = await Invitation.create({
      groupId,
      invitedBy: req.userId,
      email: email || undefined,
      phone: phone || undefined,
      token,
      status: 'pending',
      expiresAt,
      pendingMemberId: pendingMemberId || undefined,
    });

    const inviteLink = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/invite/${token}`;

    // Send SMS if phone provided
    if (phone) {
      await sendInviteSMS(phone, group.name, inviteLink);
    }

    res.status(201).json({
      message: phone ? 'SMS invitation sent' : 'Invitation created (no email provider configured)',
      inviteLink,
      token: invitation.token,
      expiresAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/invitations/:token — get invitation details (public) + pending members for claim
router.get('/:token', async (req: Request, res: Response): Promise<void> => {
  try {
    const invitation = await Invitation.findOne({ token: req.params.token })
      .populate('groupId', 'name emoji currency')
      .populate('invitedBy', 'name');

    if (!invitation) {
      res.status(404).json({ error: 'Invitation not found' });
      return;
    }

    if (invitation.status === 'accepted') {
      res.status(410).json({ error: 'Invitation already used' });
      return;
    }

    if (invitation.expiresAt < new Date()) {
      invitation.status = 'expired';
      await invitation.save();
      res.status(410).json({ error: 'Invitation has expired' });
      return;
    }

    const group = await Group.findById(invitation.groupId).lean();
    const pendingMembers =
      (group as any)?.members?.filter((m: any) => m.status === 'pending' || (!m.userId && m.displayName)) || [];

    res.json({
      ...invitation.toObject(),
      pendingMembers: pendingMembers.map((m: any) => ({
        _id: m._id,
        displayName: m.displayName,
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/invitations/:token/accept — accept invitation (authenticated), optionally claim pending member
router.post('/:token/accept', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pendingMemberId } = req.body;
    const invitation = await Invitation.findOne({ token: req.params.token });

    if (!invitation) {
      res.status(404).json({ error: 'Invitation not found' });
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

    const group = await Group.findById(invitation.groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const alreadyMember = (group.members as any[]).some(
      (m: any) => m.userId?.toString?.() === req.userId
    );

    if (pendingMemberId) {
      const pm = (group.members as any[]).find((m: any) => m._id?.toString() === pendingMemberId);
      if (!pm) {
        res.status(404).json({ error: 'Pending member not found in this group' });
        return;
      }
      if (pm.status !== 'pending' || pm.userId) {
        res.status(400).json({ error: 'Member is not pending or already claimed' });
        return;
      }
      if ((group as any).members.some((m: any) => m.userId?.toString?.() === req.userId)) {
        res.status(400).json({ error: 'User already has an active member slot in this group' });
        return;
      }
      const memberOid = pm._id;
      pm.userId = new mongoose.Types.ObjectId(req.userId);
      pm.status = 'active' as const;
      await group.save();

      const Expense = (await import('../models/Expense')).default;
      await Expense.updateMany(
        { groupId: group._id, 'participants.memberRef': memberOid },
        {
          $set: { 'participants.$[elem].userId': new mongoose.Types.ObjectId(req.userId!) },
          $unset: { 'participants.$[elem].memberRef': '' },
        },
        { arrayFilters: [{ 'elem.memberRef': memberOid }] }
      );
    } else if (!alreadyMember) {
      group.members.push({
        userId: new mongoose.Types.ObjectId(req.userId),
        role: 'member',
        status: 'active' as const,
        joinedAt: new Date(),
      });
      await group.save();
    }

    invitation.status = 'accepted';
    await invitation.save();

    res.json({ message: 'Joined group successfully', groupId: group._id, groupName: group.name });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
