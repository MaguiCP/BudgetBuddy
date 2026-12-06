import express from 'express';
import { apiLimiter } from '../middlewares/rateLimiters.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import { createGoal, getGoals, updateGoal, deleteGoal } from '../controllers/savingsGoalController.js';

const router = express.Router();

router.use(apiLimiter, userMiddleware);
router.get('/', getGoals);
router.post('/', createGoal);
router.put('/:id', updateGoal);
router.delete('/:id', deleteGoal);

export default router;
