import request from 'supertest';
import app from '../app';
import '../__tests__/setup';

// Mock Twilio SMS to avoid real API calls in tests
jest.mock('../utils/sms', () => ({
  sendInviteSMS: jest.fn().mockResolvedValue(undefined),
}));

async function registerAndLogin(name: string, email: string) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'pass123' });
  return { token: res.body.token, userId: res.body.user._id };
}

describe('Invitations API', () => {
  let aliceToken: string;
  let aliceId: string;
  let groupId: string;

  beforeEach(async () => {
    ({ token: aliceToken, userId: aliceId } = await registerAndLogin('Alice', 'alice@test.com'));

    const group = await request(app)
      .post('/api/groups')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Trip', currency: 'EUR' });
    groupId = group.body._id;
  });

  describe('POST /api/invitations/send', () => {
    it('creates invitation for unknown email and returns invite link', async () => {
      const res = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'newuser@test.com' });

      expect(res.status).toBe(201);
      expect(res.body.inviteLink).toContain('/invite/');
      expect(res.body.token).toBeDefined();
    });

    it('directly adds known user by email', async () => {
      await registerAndLogin('Bob', 'bob@test.com');

      const res = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'bob@test.com' });

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('directly');
    });

    it('creates SMS invitation and calls sendInviteSMS', async () => {
      const { sendInviteSMS } = require('../utils/sms');

      const res = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, phone: '+33612345678' });

      expect(res.status).toBe(201);
      expect(sendInviteSMS).toHaveBeenCalledWith('+33612345678', 'Trip', expect.stringContaining('/invite/'));
    });

    it('rejects missing groupId or contact', async () => {
      const res = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId });
      expect(res.status).toBe(400);
    });

    it('rejects unauthenticated', async () => {
      const res = await request(app)
        .post('/api/invitations/send')
        .send({ groupId, email: 'x@test.com' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/invitations/:token', () => {
    it('returns invitation details', async () => {
      const invite = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'new@test.com' });

      const res = await request(app).get(`/api/invitations/${invite.body.token}`);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('pending');
      expect(res.body.groupId.name).toBe('Trip');
    });

    it('returns 404 for unknown token', async () => {
      const res = await request(app).get('/api/invitations/bad-token-123');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/invitations/:token/accept', () => {
    it('adds user to group on accept', async () => {
      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');

      const invite = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'new@test.com' });

      const res = await request(app)
        .post(`/api/invitations/${invite.body.token}/accept`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(200);
      expect(res.body.groupId).toBe(groupId);

      const group = await request(app)
        .get(`/api/groups/${groupId}`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(group.body.members).toHaveLength(2);
    });

    it('rejects expired invitation', async () => {
      const Invitation = require('../models/Invitation').default;
      const invite = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'new@test.com' });

      // Force expire
      await Invitation.findOneAndUpdate(
        { token: invite.body.token },
        { expiresAt: new Date(Date.now() - 1000) }
      );

      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');
      const res = await request(app)
        .post(`/api/invitations/${invite.body.token}/accept`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(410);
      expect(res.body.error).toContain('expired');
    });

    it('rejects double accept', async () => {
      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');

      const invite = await request(app)
        .post('/api/invitations/send')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ groupId, email: 'new@test.com' });

      await request(app)
        .post(`/api/invitations/${invite.body.token}/accept`)
        .set('Authorization', `Bearer ${bobToken}`);

      const res = await request(app)
        .post(`/api/invitations/${invite.body.token}/accept`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(410);
    });
  });
});
