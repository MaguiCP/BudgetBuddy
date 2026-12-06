import express from 'express';
import { apiLimiter } from '../middlewares/rateLimiters.js';
import {
  createCategoryController,
  getAllCategoriesController,
  getCategoryController,
  updateCategoryController,
  deleteCategoryController,
} from '../controllers/categoryController.js';
import userMiddleware from '../middlewares/userMiddleware.js';

const router = express.Router();

router.post('/', apiLimiter, userMiddleware, createCategoryController);
router.get('/', apiLimiter, userMiddleware, getAllCategoriesController);
router.get('/:id', apiLimiter, userMiddleware, getCategoryController);
router.put('/:id', apiLimiter, userMiddleware, updateCategoryController);
router.delete('/:id', apiLimiter, userMiddleware, deleteCategoryController);

export default router;
