import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['description', 'amount', 'type', 'category', 'frequency', 'nextDate', 'anchorDay', 'active', 'userId', 'createdAt'];
const EDITABLE = ['description', 'amount', 'type', 'category', 'frequency', 'nextDate', 'anchorDay', 'active'];

// SQLite has no boolean type: `active` is stored as 0 or 1.
const fromRow = (row) => (row ? { ...row, active: Boolean(row.active) } : row);

export const findRecurringTransactionById = (id) => fromRow(getDb()
  .prepare('SELECT * FROM recurringTransactions WHERE id = ?')
  .get(Number(id)));

export const findRecurringTransactionsByUser = (userId) => getDb()
  .prepare('SELECT * FROM recurringTransactions WHERE userId = ? ORDER BY id')
  .all(userId)
  .map(fromRow);

export const addRecurringTransaction = (item) => {
  const { lastInsertRowid } = getDb()
    .prepare(`INSERT INTO recurringTransactions
      (description, amount, type, category, frequency, nextDate, anchorDay, active, userId, createdAt)
      VALUES (@description, @amount, @type, @category, @frequency, @nextDate, @anchorDay, @active, @userId, @createdAt)`)
    .run(toRow(item, COLUMNS));
  return findRecurringTransactionById(lastInsertRowid);
};

export const updateRecurringTransaction = (id, changes) => {
  const existing = findRecurringTransactionById(id);
  if (!existing) return null;

  getDb()
    .prepare(`UPDATE recurringTransactions SET description = @description, amount = @amount, type = @type,
      category = @category, frequency = @frequency, nextDate = @nextDate, anchorDay = @anchorDay,
      active = @active WHERE id = @id`)
    .run({ ...toRow({ ...existing, ...changes }, EDITABLE), id: existing.id });
  return findRecurringTransactionById(existing.id);
};

export const deleteRecurringTransaction = (id) => getDb()
  .prepare('DELETE FROM recurringTransactions WHERE id = ?')
  .run(Number(id)).changes > 0;
