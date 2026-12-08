import { getDb, toRow } from '../db/database.js';

const COLUMNS = ['name', 'type', 'userId', 'createdAt'];

export const findCategoryById = (id) => getDb()
  .prepare('SELECT * FROM categories WHERE id = ?')
  .get(Number(id));

export const findCategoriesByUser = (userId) => getDb()
  .prepare('SELECT * FROM categories WHERE userId = ? ORDER BY id')
  .all(userId);

export const addCategory = (category) => {
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO categories (name, type, userId, createdAt) VALUES (@name, @type, @userId, @createdAt)')
    .run(toRow(category, COLUMNS));
  return findCategoryById(lastInsertRowid);
};

export const updateCategory = (id, changes) => {
  const existing = findCategoryById(id);
  if (!existing) return null;

  getDb()
    .prepare('UPDATE categories SET name = @name, type = @type WHERE id = @id')
    .run({ ...toRow({ ...existing, ...changes }, ['name', 'type']), id: existing.id });
  return findCategoryById(existing.id);
};

export const deleteCategory = (id) => getDb()
  .prepare('DELETE FROM categories WHERE id = ?')
  .run(Number(id)).changes > 0;
