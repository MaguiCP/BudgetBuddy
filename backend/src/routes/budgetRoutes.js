import express from 'express';
import { apiLimiter } from '../middlewares/rateLimiters.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import {
  createBudgetController,
  getBudgetsController,
  updateBudgetController,
  deleteBudgetController,
} from '../controllers/budgetController.js';

const router = express.Router();

router.use(apiLimiter, userMiddleware);
router.get('/', getBudgetsController);
router.post('/', createBudgetController);
router.put('/:id', updateBudgetController);
router.delete('/:id', deleteBudgetController);

export default router;
