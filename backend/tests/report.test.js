import request from 'supertest';
import http from 'http';

import app from '../src/server';
import { tokenFrom } from './helpers/auth.js';

describe('GET /api/transaction/report', () => {
  let server;
  let token;

  const asUser = (req) => req.set('Authorization', `Bearer ${token}`);
  const report = (query) => asUser(request(server).get('/api/transaction/report')).query(query);
  const add = (amount, type, date) => asUser(request(server).post('/api/transaction'))
    .send({ description: 'Entry', amount, type, category: 'General', date });

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await request(server).post('/api/user').send({ username: 'reportuser', password: 'report-password', email: 'report@example.com' });
    token = tokenFrom(await request(server).post('/api/user/login').send({ username: 'reportuser', password: 'report-password' }));

    await add(1000, 'income', '2026-10-15');
    await add(300, 'expense', '2026-10-20');
    await add(50, 'expense', '2026-12-03');
    await add(999, 'income', '2025-01-10'); // outside every range below
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('returns each month up to `to`, oldest first, with empty months as zeros', async () => {
    const response = await report({ months: 3, to: '2026-12' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { period: '2026-10', incomeTotal: 1000, expenseTotal: 300, balance: 700 },
      { period: '2026-11', incomeTotal: 0, expenseTotal: 0, balance: 0 },
      { period: '2026-12', incomeTotal: 0, expenseTotal: 50, balance: -50 },
    ]);
  });

  it('crosses into the previous year', async () => {
    const response = await report({ months: 4, to: '2026-02' });

    expect(response.body.map((row) => row.period)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('returns the last 12 months up to the current month by default', async () => {
    const response = await report({});
    const now = new Date();
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    expect(response.body).toHaveLength(12);
    expect(response.body[11].period).toBe(current);
  });

  it.each([
    [{ months: 0 }],
    [{ months: 25 }],
    [{ months: 'abc' }],
    [{ to: '2026-13' }],
    [{ to: 'December' }],
    [{ interval: 'weekly' }],
  ])('rejects %j', async (query) => {
    const response = await report(query);

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  it("does not count other users' transactions", async () => {
    await request(server).post('/api/user').send({ username: 'reportother', password: 'report-password', email: 'other@example.com' });
    const otherToken = tokenFrom(await request(server).post('/api/user/login').send({ username: 'reportother', password: 'report-password' }));

    const response = await request(server).get('/api/transaction/report')
      .set('Authorization', `Bearer ${otherToken}`)
      .query({ months: 3, to: '2026-12' });

    expect(response.body.every((row) => row.incomeTotal === 0 && row.expenseTotal === 0)).toBe(true);
  });

  it('no longer offers the by-category list', async () => {
    const response = await asUser(request(server).get('/api/transaction/by-category'));

    expect(response.status).not.toBe(200);
  });
});
