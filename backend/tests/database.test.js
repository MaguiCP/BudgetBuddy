import fs from 'fs';
import os from 'os';
import path from 'path';

import { SCHEMA_VERSION, databaseFile, openDatabase, toDbValue, toRow } from '../src/db/database';

describe('database file', () => {
  let dir;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budgetbuddy-db-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('keeps the data after the database is closed and opened again', () => {
    const file = path.join(dir, 'nested', 'budgetbuddy.db');

    const first = openDatabase(file);
    first.prepare("INSERT INTO users (username, password, email) VALUES ('kept', 'hash', 'kept@example.com')").run();
    first.close();

    const second = openDatabase(file);
    expect(second.prepare('SELECT username, role FROM users').all()).toEqual([{ username: 'kept', role: 'user' }]);
    expect(second.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION);
    second.close();
  });
});

describe('schema', () => {
  let db;

  beforeEach(() => {
    db = openDatabase(':memory:');
  });

  afterEach(() => {
    db.close();
  });

  const addUser = (username) => db
    .prepare("INSERT INTO users (username, password, email) VALUES (?, 'hash', 'x@example.com')")
    .run(username).lastInsertRowid;

  it('treats usernames that differ only in case as the same', () => {
    addUser('Ana');

    expect(() => addUser('ana')).toThrow(/UNIQUE/);
  });

  it("deletes a user's records together with the user", () => {
    const userId = addUser('leaving');
    const now = new Date().toISOString();
    db.prepare("INSERT INTO categories (name, type, userId, createdAt) VALUES ('Food', 'expense', ?, ?)").run(userId, now);
    db.prepare("INSERT INTO transactions (amount, type, date, userId) VALUES (-5, 'expense', ?, ?)").run(now, userId);
    db.prepare("INSERT INTO budgets (month, category, amount, userId, createdAt) VALUES ('2026-12', 'Food', 100, ?, ?)").run(userId, now);
    db.prepare('INSERT INTO savingsGoals (name, targetAmount, userId, createdAt) VALUES (\'Trip\', 500, ?, ?)').run(userId, now);
    db.prepare("INSERT INTO recurringTransactions (amount, type, nextDate, userId, createdAt) VALUES (10, 'expense', ?, ?, ?)").run(now, userId, now);

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);

    ['categories', 'transactions', 'budgets', 'savingsGoals', 'recurringTransactions'].forEach((table) => {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n).toBe(0);
    });
  });

  it('refuses a record for a user that does not exist', () => {
    expect(() => db
      .prepare("INSERT INTO categories (name, type, userId, createdAt) VALUES ('Food', 'expense', 999, 'now')")
      .run()).toThrow(/FOREIGN KEY/);
  });

  it('refuses unknown types and roles', () => {
    expect(() => db
      .prepare("INSERT INTO users (username, password, email, role) VALUES ('boss', 'hash', 'b@example.com', 'owner')")
      .run()).toThrow(/CHECK/);
  });
});

describe('value conversion', () => {
  it('stores dates as ISO text, booleans as 0 or 1 and missing values as null', () => {
    expect(toDbValue(new Date('2026-12-08T10:00:00.000Z'))).toBe('2026-12-08T10:00:00.000Z');
    expect(toDbValue(true)).toBe(1);
    expect(toDbValue(false)).toBe(0);
    expect(toDbValue(undefined)).toBeNull();
    expect(toDbValue(12.5)).toBe(12.5);
  });

  it('picks only the given columns', () => {
    expect(toRow({ name: 'Food', extra: 'ignored' }, ['name', 'type'])).toEqual({ name: 'Food', type: null });
  });
});

describe('databaseFile', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('uses memory in tests', () => {
    expect(databaseFile()).toBe(':memory:');
  });

  it('uses DB_PATH, or data/budgetbuddy.db, relative to the start folder', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.DB_PATH;
    expect(databaseFile()).toBe(path.resolve(process.cwd(), 'data/budgetbuddy.db'));

    process.env.DB_PATH = 'elsewhere/my.db';
    expect(databaseFile()).toBe(path.resolve(process.cwd(), 'elsewhere/my.db'));

    process.env.DB_PATH = ':memory:';
    expect(databaseFile()).toBe(':memory:');
  });
});
