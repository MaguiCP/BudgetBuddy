import request from 'supertest';
import http from 'http';

import app from '../src/server';
import { addUser, findUserByUsername } from '../src/repositories/userRepository';
import { addRecurringTransaction, findRecurringTransactionById } from '../src/repositories/recurringTransactionRepository';
import { findTransactionsByUser } from '../src/repositories/transactionRepository';
import { MAX_CATCH_UP, generateDueRecurringTransactions } from '../src/services/recurringTransactionService';
import { tokenFrom } from './helpers/auth.js';

let userCount = 0;
const newUser = () => {
  userCount += 1;
  return addUser({ username: `due${userCount}`, password: 'hash', email: `due${userCount}@example.com`, role: 'user' }).id;
};

const addRecurring = (userId, nextDate, extra = {}) => addRecurringTransaction({
  description: 'Rent',
  amount: 700,
  type: 'expense',
  category: 'Housing',
  frequency: 'monthly',
  nextDate,
  anchorDay: new Date(nextDate).getUTCDate(),
  active: true,
  userId,
  createdAt: new Date().toISOString(),
  ...extra,
});

const day = (iso) => iso.slice(0, 10);

describe('generateDueRecurringTransactions', () => {
  it('catches up every missed month, each on its own date', () => {
    const userId = newUser();
    const recurring = addRecurring(userId, '2026-09-01T00:00:00.000Z');

    const created = generateDueRecurringTransactions(userId, new Date('2026-12-08T12:00:00Z'));

    expect(created).toBe(4);
    expect(findTransactionsByUser(userId).map((t) => [day(t.date), t.amount, t.type])).toEqual([
      ['2026-09-01', -700, 'expense'],
      ['2026-10-01', -700, 'expense'],
      ['2026-11-01', -700, 'expense'],
      ['2026-12-01', -700, 'expense'],
    ]);
    expect(day(findRecurringTransactionById(recurring.id).nextDate)).toBe('2027-01-01');
  });

  it('creates nothing the second time', () => {
    const userId = newUser();
    addRecurring(userId, '2026-11-01T00:00:00.000Z');
    const now = new Date('2026-12-08T12:00:00Z');

    generateDueRecurringTransactions(userId, now);

    expect(generateDueRecurringTransactions(userId, now)).toBe(0);
    expect(findTransactionsByUser(userId)).toHaveLength(2);
  });

  it('creates a transaction on its due day and not before', () => {
    const userId = newUser();
    addRecurring(userId, '2026-12-10T00:00:00.000Z');

    expect(generateDueRecurringTransactions(userId, new Date('2026-12-09T23:59:59Z'))).toBe(0);
    expect(generateDueRecurringTransactions(userId, new Date('2026-12-10T00:00:00Z'))).toBe(1);
  });

  it('skips paused recurring transactions', () => {
    const userId = newUser();
    const paused = addRecurring(userId, '2026-01-01T00:00:00.000Z', { active: false });

    expect(generateDueRecurringTransactions(userId, new Date('2026-12-08T12:00:00Z'))).toBe(0);
    expect(findRecurringTransactionById(paused.id).nextDate).toBe('2026-01-01T00:00:00.000Z');
  });

  it('keeps the due day across short months', () => {
    const userId = newUser();
    addRecurring(userId, '2027-01-31T00:00:00.000Z', { type: 'income', amount: 1500 });

    generateDueRecurringTransactions(userId, new Date('2027-03-31T12:00:00Z'));

    expect(findTransactionsByUser(userId).map((t) => [day(t.date), t.amount])).toEqual([
      ['2027-01-31', 1500],
      ['2027-02-28', 1500],
      ['2027-03-31', 1500],
    ]);
  });

  it(`stops at ${MAX_CATCH_UP} at a time, so a mistyped year cannot flood the account`, () => {
    const userId = newUser();
    const recurring = addRecurring(userId, '2006-01-01T00:00:00.000Z');
    const now = new Date('2026-12-08T12:00:00Z');

    expect(generateDueRecurringTransactions(userId, now)).toBe(MAX_CATCH_UP);
    expect(day(findRecurringTransactionById(recurring.id).nextDate)).toBe('2008-01-01');
    expect(generateDueRecurringTransactions(userId, now)).toBe(MAX_CATCH_UP);
  });

  it("only touches the given user's recurring transactions", () => {
    const owner = newUser();
    const other = newUser();
    addRecurring(other, '2026-11-01T00:00:00.000Z');

    expect(generateDueRecurringTransactions(owner, new Date('2026-12-08T12:00:00Z'))).toBe(0);
    expect(findTransactionsByUser(other)).toHaveLength(0);
  });
});

describe('due recurring transactions through the API', () => {
  let server;
  let token;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await request(server).post('/api/user').send({ username: 'dueapi', password: 'due-password', email: 'dueapi@example.com' });
    token = tokenFrom(await request(server).post('/api/user/login').send({ username: 'dueapi', password: 'due-password' }));
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const asUser = (req) => req.set('Authorization', `Bearer ${token}`);

  it('creates a due transaction when the user opens a list, once', async () => {
    // Yesterday is always due, whatever day the tests run.
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const created = await asUser(request(server).post('/api/recurring-transaction'))
      .send({ description: 'Internet', amount: 30, type: 'expense', category: 'Home', nextDate: yesterday });
    expect(created.status).toBe(201);

    const first = await asUser(request(server).get('/api/transaction'));
    const second = await asUser(request(server).get('/api/transaction/summary'));
    const recurring = await asUser(request(server).get('/api/recurring-transaction'));

    const internet = first.body.transactions.filter((t) => t.description === 'Internet');
    expect(internet).toHaveLength(1);
    expect(day(internet[0].date)).toBe(yesterday);
    expect(second.status).toBe(200);
    expect(new Date(recurring.body[0].nextDate).getTime()).toBeGreaterThan(Date.now());

    const again = await asUser(request(server).get('/api/transaction'));
    expect(again.body.transactions.filter((t) => t.description === 'Internet')).toHaveLength(1);
  });

  it('runs before the budgets list too', async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await asUser(request(server).post('/api/recurring-transaction'))
      .send({ description: 'Phone', amount: 15, type: 'expense', category: 'Home', nextDate: yesterday });
    const { id: userId } = findUserByUsername('dueapi');
    expect(findTransactionsByUser(userId).filter((t) => t.description === 'Phone')).toHaveLength(0);

    const response = await asUser(request(server).get('/api/budget'));

    expect(response.status).toBe(200);
    expect(findTransactionsByUser(userId).filter((t) => t.description === 'Phone')).toHaveLength(1);
  });
});
