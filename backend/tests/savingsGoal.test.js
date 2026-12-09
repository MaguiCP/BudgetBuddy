import request from 'supertest';
import app from '../src/server';
import http from 'http';
import { tokenFrom } from './helpers/auth.js';

describe('Savings goals API', () => {
  let server;
  let token;
  let goalId;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await request(server).post('/api/user').send({ username: 'goaluser', password: 'goalpassword', email: 'goaluser@example.com' });
    const login = await request(server).post('/api/user/login').send({ username: 'goaluser', password: 'goalpassword' });
    token = tokenFrom(login);
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('creates, updates, lists and deletes a savings goal', async () => {
    const create = await request(server)
      .post('/api/savings-goal')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Emergency fund', targetAmount: 1000, currentAmount: 200, deadline: '2027-01-01' });

    expect(create.status).toBe(201);
    goalId = create.body.goal.id;
    expect(create.body.goal.currentAmount).toBe(200);

    const list = await request(server).get('/api/savings-goal').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: goalId, name: 'Emergency fund' })]));

    const update = await request(server)
      .put(`/api/savings-goal/${goalId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Emergency fund', targetAmount: 1000, currentAmount: 500, deadline: '2027-01-01' });
    expect(update.status).toBe(200);
    expect(update.body.goal.currentAmount).toBe(500);

    const remove = await request(server).delete(`/api/savings-goal/${goalId}`).set('Authorization', `Bearer ${token}`);
    expect(remove.status).toBe(200);
  });

  it('rejects invalid savings goal data', async () => {
    const response = await request(server)
      .post('/api/savings-goal')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'X', targetAmount: 0 });
    expect(response.status).toBe(400);
  });

  it('returns 404 for a savings goal that does not exist', async () => {
    const update = await request(server)
      .put('/api/savings-goal/999')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Holiday', targetAmount: 500 });
    const remove = await request(server).delete('/api/savings-goal/999').set('Authorization', `Bearer ${token}`);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);
  });

  it('rejects an invalid savings goal id', async () => {
    const response = await request(server).delete('/api/savings-goal/abc').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(400);
  });

  it('keeps the saved amount when an update omits it', async () => {
    const create = await request(server)
      .post('/api/savings-goal')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bike', targetAmount: 800, currentAmount: 300 });

    const update = await request(server)
      .put(`/api/savings-goal/${create.body.goal.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Road bike', targetAmount: 900 });

    expect(update.status).toBe(200);
    expect(update.body.goal).toEqual(expect.objectContaining({ name: 'Road bike', targetAmount: 900, currentAmount: 300 }));
  });
});
