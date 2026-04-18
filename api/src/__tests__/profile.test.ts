import request from 'supertest';
import app from '../app';
import '../__tests__/setup';

async function registerAndLogin(name: string, email: string, password = 'pass123') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  return { token: res.body.token, userId: res.body.user._id };
}

describe('Profile API', () => {
  let token: string;
  let userId: string;

  beforeEach(async () => {
    ({ token, userId } = await registerAndLogin('Alice', 'alice@test.com'));
  });

  describe('GET /api/profile', () => {
    it('returns profile without password', async () => {
      const res = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Alice');
      expect(res.body.email).toBe('alice@test.com');
      expect(res.body.password).toBeUndefined();
    });

    it('returns preferences with defaults', async () => {
      const res = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.preferences).toBeDefined();
      expect(res.body.preferences.language).toBe('en');
      expect(res.body.preferences.darkMode).toBe(false);
      expect(res.body.preferences.notifications).toBe(true);
    });

    it('rejects unauthenticated requests', async () => {
      const res = await request(app).get('/api/profile');
      expect(res.status).toBe(401);
    });
  });

  describe('PUT /api/profile', () => {
    it('updates name and nickname', async () => {
      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Alice B', nickname: 'Ali' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Alice B');
      expect(res.body.nickname).toBe('Ali');
    });

    it('updates language preference', async () => {
      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ preferences: { language: 'fr', darkMode: true, notifications: false } });

      expect(res.status).toBe(200);
      expect(res.body.preferences.language).toBe('fr');
      expect(res.body.preferences.darkMode).toBe(true);
      expect(res.body.preferences.notifications).toBe(false);
    });

    it('does not return password field', async () => {
      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Alice Updated' });

      expect(res.status).toBe(200);
      expect(res.body.password).toBeUndefined();
    });
  });

  describe('PUT /api/profile/password', () => {
    it('changes password with correct current password', async () => {
      const res = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'pass123', newPassword: 'newpass456' });

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('Password updated');
    });

    it('can log in with new password after change', async () => {
      await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'pass123', newPassword: 'newpass456' });

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@test.com', password: 'newpass456' });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toBeDefined();
    });

    it('rejects wrong current password', async () => {
      const res = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'wrongpass', newPassword: 'newpass456' });

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('incorrect');
    });

    it('rejects missing fields', async () => {
      const res = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'pass123' });

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/profile', () => {
    it('deletes the account', async () => {
      const res = await request(app)
        .delete('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('deleted');
    });

    it('removes user from all their groups', async () => {
      // Create a group as Alice
      const groupRes = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip', currency: 'EUR' });
      const groupId = groupRes.body._id;

      // Delete Alice's account
      await request(app)
        .delete('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      // Alice's token is no longer valid (user deleted), but we can check the group
      // by creating a second user and verifying Alice is not in the group members
      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');

      // Group still exists but Alice is no longer a member
      const Group = require('../models/Group').default;
      const group = await Group.findById(groupId);
      const memberIds = group.members.map((m: any) => m.userId.toString());
      expect(memberIds).not.toContain(userId);
    });

    it('subsequent auth requests with same token fail', async () => {
      await request(app)
        .delete('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      // The token is still valid JWT-wise, but the user no longer exists
      const res = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });
});
