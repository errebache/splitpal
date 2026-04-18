import request from 'supertest';
import app from '../app';
import '../__tests__/setup';

async function registerAndLogin(name: string, email: string) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'pass123' });
  return { token: res.body.token, userId: res.body.user._id };
}

async function createGroup(token: string) {
  const res = await request(app)
    .post('/api/groups')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Trip', currency: 'EUR' });
  return res.body;
}

describe('Expenses API', () => {
  let aliceToken: string;
  let aliceId: string;
  let groupId: string;

  beforeEach(async () => {
    ({ token: aliceToken, userId: aliceId } = await registerAndLogin('Alice', 'alice@test.com'));
    const group = await createGroup(aliceToken);
    groupId = group._id;
  });

  describe('POST /api/groups/:id/expenses', () => {
    it('creates expense with equal split', async () => {
      const res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          title: 'Dinner',
          amount: 60,
          paidBy: aliceId,
          participants: [{ userId: aliceId }],
          splitMode: 'equal',
          category: 'food',
        });

      expect(res.status).toBe(201);
      expect(res.body.title).toBe('Dinner');
      expect(res.body.participants[0].share).toBe(60);
    });

    it('creates expense with custom split', async () => {
      const { userId: bobId } = await registerAndLogin('Bob', 'bob@test.com');
      await request(app)
        .post(`/api/groups/${groupId}/invite`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ email: 'bob@test.com' });

      const res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          title: 'Hotel',
          amount: 100,
          paidBy: aliceId,
          participants: [
            { userId: aliceId, share: 60 },
            { userId: bobId, share: 40 },
          ],
          splitMode: 'custom',
        });

      expect(res.status).toBe(201);
      const shares = res.body.participants.map((p: any) => p.share);
      expect(shares).toContain(60);
      expect(shares).toContain(40);
    });

    it('rejects missing required fields', async () => {
      const res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Test' });
      expect(res.status).toBe(400);
    });

    it('rejects non-member access', async () => {
      const { token: bobToken } = await registerAndLogin('Bob', 'bob@test.com');
      const res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }] });
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/groups/:id/expenses', () => {
    it('returns all expenses for the group', async () => {
      await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal' });

      await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Taxi', amount: 20, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal' });

      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });
  });

  describe('DELETE /api/groups/:id/expenses/:eid', () => {
    it('deletes an expense', async () => {
      const created = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal' });

      const res = await request(app)
        .delete(`/api/groups/${groupId}/expenses/${created.body._id}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);

      const list = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(list.body).toHaveLength(0);
    });
  });

  describe('GET /api/groups/:id/expenses/:eid', () => {
    it('returns a single expense by id', async () => {
      const created = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal', notes: 'Nice place' });

      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses/${created.body._id}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.title).toBe('Dinner');
      expect(res.body.notes).toBe('Nice place');
      expect(res.body.paidBy.name).toBe('Alice');
    });

    it('returns 404 for unknown expense id', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses/000000000000000000000000`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/groups/:id/expenses/:eid (edit)', () => {
    it('updates title and amount', async () => {
      const created = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal' });

      const res = await request(app)
        .put(`/api/groups/${groupId}/expenses/${created.body._id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner Updated', amount: 80, notes: 'Great food' });

      expect(res.status).toBe(200);
      expect(res.body.title).toBe('Dinner Updated');
      expect(res.body.amount).toBe(80);
      expect(res.body.notes).toBe('Great food');
    });
  });

  describe('PUT /api/groups/:id/expenses/:eid/archive', () => {
    let expenseId: string;

    beforeEach(async () => {
      const created = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal' });
      expenseId = created.body._id;
    });

    it('archives a non-archived expense', async () => {
      const res = await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.archived).toBe(true);
    });

    it('unarchives an archived expense (toggle)', async () => {
      // Archive first
      await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      // Then unarchive
      const res = await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.archived).toBe(false);
    });

    it('hides archived expenses from default list', async () => {
      await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(0);
    });

    it('shows archived expenses with ?showArchived=true', async () => {
      await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses?showArchived=true`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].archived).toBe(true);
    });
  });

  describe('GET /api/groups/:id/expenses — search', () => {
    beforeEach(async () => {
      await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Restaurant dinner', amount: 60, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal', category: 'food' });

      await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'Train ticket', amount: 30, paidBy: aliceId, participants: [{ userId: aliceId }], splitMode: 'equal', category: 'transport' });
    });

    it('filters expenses by search query on title', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses?search=dinner`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('Restaurant dinner');
    });

    it('filters expenses by category query param', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses?category=transport`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('Train ticket');
    });

    it('returns all expenses when no search query', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });
  });
});
