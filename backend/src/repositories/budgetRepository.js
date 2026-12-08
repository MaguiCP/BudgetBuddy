import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['month', 'category', 'amount', 'userId', 'createdAt'];

export const findBudgetById = (id) => getDb()
  .prepare('SELECT * FROM budgets WHERE id = ?')
  .get(Number(id));

export const findBudgetsByUser = (userId) => getDb()
  .prepare('SELECT * FROM budgets WHERE userId = ? ORDER BY id')
  .all(userId);

export const addBudget = (budget) => {
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO budgets (month, category, amount, userId, createdAt) VALUES (@month, @category, @amount, @userId, @createdAt)')
    .run(toRow(budget, COLUMNS));
  return findBudgetById(lastInsertRowid);
};

export const updateBudget = (id, changes) => {
  const existing = findBudgetById(id);
  if (!existing) return null;

  getDb()
    .prepare('UPDATE budgets SET month = @month, category = @category, amount = @amount WHERE id = @id')
    .run({ ...toRow({ ...existing, ...changes }, ['month', 'category', 'amount']), id: existing.id });
  return findBudgetById(existing.id);
};

export const deleteBudget = (id) => getDb()
  .prepare('DELETE FROM budgets WHERE id = ?')
  .run(Number(id)).changes > 0;
