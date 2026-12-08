import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

// Each entry upgrades the schema by one version. SQLite keeps the number of the
// last one applied in `PRAGMA user_version`, so a database only runs the steps
// it has not seen yet. To change the schema later, add a new entry at the end;
// never edit one that has already run on someone's database.
const migrations = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))
  );

  CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT,
    amount REAL NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category TEXT,
    date TEXT NOT NULL,
    userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE
  );

  CREATE TABLE budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE savingsGoals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    targetAmount REAL NOT NULL,
    currentAmount REAL NOT NULL DEFAULT 0,
    deadline TEXT,
    userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE recurringTransactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT,
    amount REAL NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category TEXT,
    frequency TEXT NOT NULL DEFAULT 'monthly',
    nextDate TEXT NOT NULL,
    anchorDay INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL
  );

  CREATE INDEX categories_user ON categories (userId);
  CREATE INDEX transactions_user ON transactions (userId);
  CREATE INDEX budgets_user ON budgets (userId);
  CREATE INDEX savingsGoals_user ON savingsGoals (userId);
  CREATE INDEX recurringTransactions_user ON recurringTransactions (userId);
  `,
];

export const SCHEMA_VERSION = migrations.length;

const migrate = (db) => {
  const current = db.pragma('user_version', { simple: true });
  migrations.slice(current).forEach((sql, index) => {
    // A step and its version number are saved together, or not at all.
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${current + index + 1}`);
    })();
  });
};

// Opens (and creates, if needed) a database and brings its schema up to date.
export const openDatabase = (file) => {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }

  const db = new Database(file);
  // SQLite only enforces REFERENCES ... ON DELETE CASCADE when this is on.
  db.pragma('foreign_keys = ON');
  if (file !== ':memory:') {
    // Write-ahead logging: faster writes, and reads do not wait for them.
    db.pragma('journal_mode = WAL');
  }

  migrate(db);
  return db;
};

// Tests always get a fresh database in memory; Jest runs each test file in its
// own module registry, so every file starts empty. Otherwise the file comes
// from DB_PATH, relative to the folder the backend is started from, and
// DB_PATH=:memory: keeps everything in memory (nothing is saved).
export const databaseFile = () => {
  if (process.env.NODE_ENV === 'test' || process.env.DB_PATH === ':memory:') return ':memory:';
  return path.resolve(process.cwd(), process.env.DB_PATH || 'data/budgetbuddy.db');
};

let connection = null;

// The connection is opened on first use, after dotenv has loaded DB_PATH.
export const getDb = () => {
  if (!connection) {
    connection = openDatabase(databaseFile());
  }
  return connection;
};

// Runs fn inside one SQLite transaction: if it throws, none of its writes stay.
export const inTransaction = (fn) => getDb().transaction(fn)();

export const closeDb = () => {
  if (connection) {
    connection.close();
    connection = null;
  }
};

// SQLite stores text, numbers and null: dates become ISO strings and booleans
// 0 or 1. Undefined becomes null so a missing optional field is stored empty.
export const toDbValue = (value) => {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value === undefined ? null : value;
};

// Picks the given columns from an object, converted for SQLite.
export const toRow = (record, columns) => Object.fromEntries(
  columns.map((column) => [column, toDbValue(record[column])]),
);
