import request from 'supertest';
import app from '../app';
import '../__tests__/setup';

async function registerAndLogin(name: string, email: string) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'pass123' });
  return { token: res.body.token, userId: res.body.user._id };
}

describe('Balances & Settlements API', () => {
  let aliceToken: string;
  let aliceId: string;
  let bobId: string;
  let charlieId: string;
  let groupId: string;

  beforeEach(async () => {
    ({ token: aliceToken, userId: aliceId } = await registerAndLogin('Alice', 'alice@test.com'));
    ({ userId: bobId } = await registerAndLogin('Bob', 'bob@test.com'));
    ({ userId: charlieId } = await registerAndLogin('Charlie', 'charlie@test.com'));

    const group = await request(app)
      .post('/api/groups')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Trip', currency: 'EUR' });
    groupId = group.body._id;

    await request(app).post(`/api/groups/${groupId}/invite`)
      .set('Authorization', `Bearer ${aliceToken}`).send({ email: 'bob@test.com' });
    await request(app).post(`/api/groups/${groupId}/invite`)
      .set('Authorization', `Bearer ${aliceToken}`).send({ email: 'charlie@test.com' });

    // Alice pays 90€ (30 each)
    await request(app).post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Dinner', amount: 90, paidBy: aliceId, splitMode: 'equal',
        participants: [{ userId: aliceId }, { userId: bobId }, { userId: charlieId }],
      });

    // Bob pays 60€ (20 each)
    const { token: bobToken } = await request(app).post('/api/auth/login')
      .send({ email: 'bob@test.com', password: 'pass123' }).then(r => ({ token: r.body.token }));
    await request(app).post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        title: 'Hotel', amount: 60, paidBy: bobId, splitMode: 'equal',
        participants: [{ userId: aliceId }, { userId: bobId }, { userId: charlieId }],
      });
  });

  describe('GET /api/groups/:id/balances', () => {
    it('returns correct net balances', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/balances`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      const map = Object.fromEntries(res.body.map((b: any) => [b.name, b.netAmount]));
      expect(map['Alice']).toBe(40);
      expect(map['Bob']).toBe(10);
      expect(map['Charlie']).toBe(-50);
    });
  });

  describe('GET /api/groups/:id/transactions', () => {
    it('minimizes to 2 transactions', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/transactions`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);

      const charlieOwes = res.body.filter((t: any) => t.fromName === 'Charlie');
      expect(charlieOwes).toHaveLength(2);
      const totalOwed = charlieOwes.reduce((s: number, t: any) => s + t.amount, 0);
      expect(totalOwed).toBe(50);
    });
  });

  describe('POST /api/groups/:id/settlements', () => {
    it('creates a settlement record', async () => {
      const res = await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ from: charlieId, to: aliceId, amount: 40 });

      expect(res.status).toBe(201);
      expect(res.body.settled).toBe(true);
      expect(res.body.amount).toBe(40);
    });
  });

  describe('GET /api/groups/:id/settlements', () => {
    it('returns settlement history', async () => {
      await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ from: charlieId, to: aliceId, amount: 40 });

      const res = await request(app)
        .get(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].amount).toBe(40);
    });
  });

  describe('GET /api/groups/:id/stats', () => {
    it('returns totalSpent and expenseCount', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      // Alice paid 90, Bob paid 60
      expect(res.body.totalSpent).toBe(150);
      expect(res.body.expenseCount).toBe(2);
      expect(res.body.averageExpense).toBe(75);
    });

    it('returns byCategory breakdown', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      // Both expenses use default category 'other'
      expect(res.body.byCategory).toHaveLength(1);
      expect(res.body.byCategory[0].category).toBe('other');
      expect(res.body.byCategory[0].total).toBe(150);
      expect(res.body.byCategory[0].count).toBe(2);
    });

    it('returns correct byMember totals', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      const alice = res.body.byMember.find((m: any) => m.name === 'Alice');
      const charlie = res.body.byMember.find((m: any) => m.name === 'Charlie');

      // Alice paid 90, owes 30+20=50 → balance = +40
      expect(alice.totalPaid).toBe(90);
      expect(alice.totalOwed).toBe(50);
      expect(alice.balance).toBe(40);

      // Charlie paid 0, owes 30+20=50 → balance = -50
      expect(charlie.totalPaid).toBe(0);
      expect(charlie.totalOwed).toBe(50);
      expect(charlie.balance).toBe(-50);
    });

    it('returns correct topSpender', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.topSpender).not.toBeNull();
      expect(res.body.topSpender.name).toBe('Alice');
      expect(res.body.topSpender.amount).toBe(90);
    });

    it('returns byMonth array with 6 entries', async () => {
      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.byMonth).toHaveLength(6);
      // Current month should have the 2 test expenses totalling 150
      const lastEntry = res.body.byMonth[5];
      expect(lastEntry.total).toBe(150);
    });

    it('excludes archived expenses from stats', async () => {
      // Archive one of the expenses
      const expenses = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${aliceToken}`);
      const expenseId = expenses.body[0]._id;

      await request(app)
        .put(`/api/groups/${groupId}/expenses/${expenseId}/archive`)
        .set('Authorization', `Bearer ${aliceToken}`);

      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.expenseCount).toBe(1);
      expect(res.body.totalSpent).toBeLessThan(150);
    });

    it('rejects non-member access', async () => {
      const outsiderRes = await request(app).post('/api/auth/register')
        .send({ name: 'Eve', email: 'eve@test.com', password: 'pass123' });
      const eveToken = outsiderRes.body.token;

      const res = await request(app)
        .get(`/api/groups/${groupId}/stats`)
        .set('Authorization', `Bearer ${eveToken}`);

      expect(res.status).toBe(403);
    });
  });
});
