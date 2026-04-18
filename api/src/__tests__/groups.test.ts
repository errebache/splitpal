import request from 'supertest';
import app from '../app';
import '../__tests__/setup';

async function registerAndLogin(name: string, email: string) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'pass123' });
  return { token: res.body.token, userId: res.body.user._id };
}

describe('Groups API', () => {
  let token: string;
  let userId: string;

  beforeEach(async () => {
    ({ token, userId } = await registerAndLogin('Alice', 'alice@test.com'));
  });

  describe('POST /api/groups', () => {
    it('creates a group and sets creator as admin', async () => {
      const res = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip', emoji: '✈️', currency: 'EUR' });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Trip');
      expect(res.body.members[0].role).toBe('admin');
      expect(res.body.members[0].userId._id).toBe(userId);
    });

    it('rejects missing name', async () => {
      const res = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ currency: 'EUR' });
      expect(res.status).toBe(400);
    });

    it('rejects unauthenticated request', async () => {
      const res = await request(app).post('/api/groups').send({ name: 'Trip' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/groups', () => {
    it('returns only groups the user belongs to', async () => {
      await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'My Group' });

      const { token: otherToken } = await registerAndLogin('Bob', 'bob@test.com');
      await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ name: 'Other Group' });

      const res = await request(app)
        .get('/api/groups')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].name).toBe('My Group');
    });
  });

  describe('POST /api/groups/:id/invite', () => {
    it('adds a user to the group by email', async () => {
      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');
      const group = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip' });

      const res = await request(app)
        .post(`/api/groups/${group.body._id}/invite`)
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'bob@test.com' });

      expect(res.status).toBe(200);
      expect(res.body.members).toHaveLength(2);
    });

    it('rejects inviting non-existent email', async () => {
      const group = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip' });

      const res = await request(app)
        .post(`/api/groups/${group.body._id}/invite`)
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'nobody@test.com' });

      expect(res.status).toBe(404);
    });

    it('rejects duplicate invite', async () => {
      await registerAndLogin('Bob', 'bob@test.com');
      const group = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip' });

      await request(app)
        .post(`/api/groups/${group.body._id}/invite`)
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'bob@test.com' });

      const res = await request(app)
        .post(`/api/groups/${group.body._id}/invite`)
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'bob@test.com' });

      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/groups/:id/leave', () => {
    it('removes user from group', async () => {
      const group = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Trip' });

      const res = await request(app)
        .delete(`/api/groups/${group.body._id}/leave`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);

      const groups = await request(app)
        .get('/api/groups')
        .set('Authorization', `Bearer ${token}`);
      expect(groups.body).toHaveLength(0);
    });
  });
});
