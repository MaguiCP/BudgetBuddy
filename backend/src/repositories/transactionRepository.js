import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['description', 'amount', 'type', 'category', 'date', 'userId'];

export const findTransactionById = (id) => getDb()
  .prepare('SELECT * FROM transactions WHERE id = ?')
  .get(Number(id));

export const findTransactionsByUser = (userId) => getDb()
  .prepare('SELECT * FROM transactions WHERE userId = ? ORDER BY id')
  .all(userId);

export const addTransaction = (transaction) => {
  const { lastInsertRowid } = getDb()
    .prepare(`INSERT INTO transactions (description, amount, type, category, date, userId)
      VALUES (@description, @amount, @type, @category, @date, @userId)`)
    .run(toRow(transaction, COLUMNS));
  return findTransactionById(lastInsertRowid);
};

export const updateTransaction = (id, changes) => {
  const existing = findTransactionById(id);
  if (!existing) return null;

  getDb()
    .prepare(`UPDATE transactions SET description = @description, amount = @amount, type = @type,
      category = @category, date = @date WHERE id = @id`)
    .run({ ...toRow({ ...existing, ...changes }, COLUMNS), id: existing.id });
  return findTransactionById(existing.id);
};

export const deleteTransaction = (id) => getDb()
  .prepare('DELETE FROM transactions WHERE id = ?')
  .run(Number(id)).changes > 0;
