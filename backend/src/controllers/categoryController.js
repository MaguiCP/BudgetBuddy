import {
  createCategory,
  deleteCategoryById,
  getAllCategories,
  getCategoryById,
  updateCategoryById,
} from '../services/categoryService.js';

export const createCategoryController = async (req, res) => {
  const category = await createCategory(req.body, req.user.id);
  res.status(201).json({ message: 'Category created successfully!', category });
};

export const getAllCategoriesController = (req, res) => {
  res.status(200).json(getAllCategories(req.user.id));
};

export const getCategoryController = async (req, res) => {
  const category = await getCategoryById(req.params, req.user.id);
  res.status(200).json(category);
};

export const updateCategoryController = async (req, res) => {
  const category = await updateCategoryById(req.params, req.body, req.user.id);
  res.status(200).json({ message: 'Category updated successfully!', category });
};

export const deleteCategoryController = async (req, res) => {
  await deleteCategoryById(req.params, req.user.id);
  res.status(200).json({ message: 'Category deleted successfully!' });
};
