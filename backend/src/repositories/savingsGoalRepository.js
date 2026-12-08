import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['name', 'targetAmount', 'currentAmount', 'deadline', 'userId', 'createdAt'];

export const findSavingsGoalById = (id) => getDb()
  .prepare('SELECT * FROM savingsGoals WHERE id = ?')
  .get(Number(id));

export const findSavingsGoalsByUser = (userId) => getDb()
  .prepare('SELECT * FROM savingsGoals WHERE userId = ? ORDER BY id')
  .all(userId);

export const addSavingsGoal = (goal) => {
  const { lastInsertRowid } = getDb()
    .prepare(`INSERT INTO savingsGoals (name, targetAmount, currentAmount, deadline, userId, createdAt)
      VALUES (@name, @targetAmount, @currentAmount, @deadline, @userId, @createdAt)`)
    .run(toRow(goal, COLUMNS));
  return findSavingsGoalById(lastInsertRowid);
};

export const updateSavingsGoal = (id, changes) => {
  const existing = findSavingsGoalById(id);
  if (!existing) return null;

  getDb()
    .prepare(`UPDATE savingsGoals SET name = @name, targetAmount = @targetAmount,
      currentAmount = @currentAmount, deadline = @deadline WHERE id = @id`)
    .run({ ...toRow({ ...existing, ...changes }, ['name', 'targetAmount', 'currentAmount', 'deadline']), id: existing.id });
  return findSavingsGoalById(existing.id);
};

export const deleteSavingsGoal = (id) => getDb()
  .prepare('DELETE FROM savingsGoals WHERE id = ?')
  .run(Number(id)).changes > 0;
