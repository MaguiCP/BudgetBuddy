import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['username', 'password', 'email', 'role'];

export const findUserById = (id) => getDb()
  .prepare('SELECT * FROM users WHERE id = ?')
  .get(Number(id));

// The username column is COLLATE NOCASE, so "Ana" finds "ana".
export const findUserByUsername = (username) => getDb()
  .prepare('SELECT * FROM users WHERE username = ?')
  .get(username);

export const getUsers = () => getDb().prepare('SELECT * FROM users ORDER BY id').all();

export const addUser = (user) => {
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO users (username, password, email, role) VALUES (@username, @password, @email, @role)')
    .run(toRow(user, COLUMNS));
  return findUserById(lastInsertRowid);
};

// Takes the whole user or only the fields to change.
export const updateUser = (id, changes) => {
  const existing = findUserById(id);
  if (!existing) return null;

  getDb()
    .prepare('UPDATE users SET username = @username, password = @password, email = @email, role = @role WHERE id = @id')
    .run({ ...toRow({ ...existing, ...changes }, COLUMNS), id: existing.id });
  return findUserById(existing.id);
};

// The user's categories, transactions, budgets, goals and recurring
// transactions go with it (ON DELETE CASCADE).
export const deleteUser = (id) => getDb()
  .prepare('DELETE FROM users WHERE id = ?')
  .run(Number(id)).changes > 0;
