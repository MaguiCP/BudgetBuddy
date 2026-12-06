import { asyncHandler } from '../middlewares/errorHandler.js';
import {
  createSavingsGoal,
  deleteSavingsGoalById,
  getUserSavingsGoals,
  updateSavingsGoalById,
} from '../services/savingsGoalService.js';

export const createGoal = asyncHandler(async (req, res) => {
  const goal = await createSavingsGoal(req.body, req.user.id);
  res.status(201).json({ goal });
});

export const getGoals = (req, res) => {
  res.status(200).json(getUserSavingsGoals(req.user.id));
};

export const updateGoal = asyncHandler(async (req, res) => {
  const goal = await updateSavingsGoalById(req.params, req.body, req.user.id);
  res.status(200).json({ goal });
});

export const deleteGoal = asyncHandler(async (req, res) => {
  await deleteSavingsGoalById(req.params, req.user.id);
  res.status(200).json({ message: 'Savings goal deleted successfully.' });
});
