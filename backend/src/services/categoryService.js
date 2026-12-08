import { ConflictError, NotFoundError } from '../errors.js';
import Category from '../models/Category.js';
import {
  addCategory,
  deleteCategory,
  findCategoriesByUser,
  findCategoryById,
  updateCategory,
} from '../repositories/categoryRepository.js';
import { validateCategory, validateCategoryId } from '../validation/categoryValidation.js';

export const createCategory = async (categoryData, userId) => {
  const validatedCategory = await validateCategory(categoryData);
  const existingCategory = findCategoriesByUser(userId).find(
    (category) => category.name.toLowerCase() === validatedCategory.name.toLowerCase()
  );

  if (existingCategory) {
    throw new ConflictError('Category already exists.');
  }

  return addCategory(new Category(validatedCategory.name, validatedCategory.type, userId));
};

export const getAllCategories = (userId) => {
  return findCategoriesByUser(userId);
};

export const getCategoryById = async (idData, userId) => {
  const { id } = await validateCategoryId(idData);
  const category = findCategoryById(id);

  if (!category || category.userId !== userId) {
    throw new NotFoundError('Category not found.');
  }

  return category;
};

export const updateCategoryById = async (idData, categoryData, userId) => {
  const { id } = await validateCategoryId(idData);
  const existingCategory = findCategoryById(id);

  if (!existingCategory || existingCategory.userId !== userId) {
    throw new NotFoundError('Category not found.');
  }

  const validatedCategory = await validateCategory(categoryData);
  return updateCategory(id, validatedCategory);
};

export const deleteCategoryById = async (idData, userId) => {
  const { id } = await validateCategoryId(idData);
  const category = findCategoryById(id);

  if (!category || category.userId !== userId) {
    throw new NotFoundError('Category not found.');
  }

  deleteCategory(id);
};
