import request from 'supertest';
import app from '../src/server';
import http from 'http';
import { tokenFrom } from './helpers/auth.js';

describe('Recurring transactions API', () => {
  let server;
  let token;
  let recurringId;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await request(server).post('/api/user').send({ username: 'recurringuser', password: 'recurringpassword', email: 'recurring@example.com' });
    const login = await request(server).post('/api/user/login').send({ username: 'recurringuser', password: 'recurringpassword' });
    token = tokenFrom(login);
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('creates and generates a recurring expense', async () => {
    const create = await request(server)
      .post('/api/recurring-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Rent', amount: 700, type: 'expense', category: 'Housing', nextDate: '2026-10-01' });

    expect(create.status).toBe(201);
    recurringId = create.body.recurringTransaction.id;

    const generate = await request(server)
      .post(`/api/recurring-transaction/${recurringId}/generate`)
      .set('Authorization', `Bearer ${token}`);

    expect(generate.status).toBe(201);
    expect(generate.body.recurringTransaction.nextDate).toContain('2026-11');

    const transactions = await request(server)
      .get('/api/transaction')
      .set('Authorization', `Bearer ${token}`);
    expect(transactions.body.transactions).toEqual(expect.arrayContaining([
      expect.objectContaining({ description: 'Rent', amount: -700, type: 'expense' }),
    ]));
  });

  it('lists and updates a recurring transaction', async () => {
    const list = await request(server)
      .get('/api/recurring-transaction')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: recurringId })]));

    const update = await request(server)
      .put(`/api/recurring-transaction/${recurringId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Rent', amount: 750, type: 'expense', category: 'Housing', nextDate: '2026-11-01' });
    expect(update.status).toBe(200);
    expect(update.body.recurringTransaction.amount).toBe(750);
  });

  it('rejects invalid recurring transaction data', async () => {
    const response = await request(server)
      .post('/api/recurring-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Rent', amount: -5, type: 'expense', category: 'Housing' });
    expect(response.status).toBe(400);
  });

  it('does not generate an inactive recurring transaction', async () => {
    const update = await request(server)
      .put(`/api/recurring-transaction/${recurringId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Rent', amount: 750, type: 'expense', category: 'Housing', nextDate: '2026-11-01', active: false });
    expect(update.status).toBe(200);

    const generate = await request(server)
      .post(`/api/recurring-transaction/${recurringId}/generate`)
      .set('Authorization', `Bearer ${token}`);
    expect(generate.status).toBe(400);
    expect(generate.body.error).toMatch(/inactive/i);
  });

  it('returns 404 for a recurring transaction that does not exist', async () => {
    const payload = { description: 'Rent', amount: 700, type: 'expense', category: 'Housing', nextDate: '2026-10-01' };
    const update = await request(server).put('/api/recurring-transaction/999').set('Authorization', `Bearer ${token}`).send(payload);
    const generate = await request(server).post('/api/recurring-transaction/999/generate').set('Authorization', `Bearer ${token}`);
    const remove = await request(server).delete('/api/recurring-transaction/999').set('Authorization', `Bearer ${token}`);
    expect(update.status).toBe(404);
    expect(generate.status).toBe(404);
    expect(remove.status).toBe(404);
  });

  it('deletes a recurring transaction', async () => {
    const remove = await request(server)
      .delete(`/api/recurring-transaction/${recurringId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(remove.status).toBe(200);
  });

  it('keeps the due day across short months when generating', async () => {
    const create = await request(server)
      .post('/api/recurring-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Salary', amount: 1500, type: 'income', category: 'Work', nextDate: '2027-01-31' });
    const id = create.body.recurringTransaction.id;

    const generate = () => request(server).post(`/api/recurring-transaction/${id}/generate`).set('Authorization', `Bearer ${token}`);

    expect((await generate()).body.recurringTransaction.nextDate).toContain('2027-02-28');
    expect((await generate()).body.recurringTransaction.nextDate).toContain('2027-03-31');
  });

  it('keeps a paused recurring transaction paused when an update omits active', async () => {
    const create = await request(server)
      .post('/api/recurring-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Gym', amount: 30, type: 'expense', category: 'Health', nextDate: '2026-10-05', active: false });
    const id = create.body.recurringTransaction.id;

    const update = await request(server)
      .put(`/api/recurring-transaction/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Gym', amount: 35, type: 'expense', category: 'Health', nextDate: '2026-10-05' });

    expect(update.status).toBe(200);
    expect(update.body.recurringTransaction.active).toBe(false);
    expect(update.body.recurringTransaction.amount).toBe(35);
  });
});
