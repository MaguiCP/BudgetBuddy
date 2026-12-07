import {
  createSavingsGoal,
  deleteSavingsGoalById,
  getUserSavingsGoals,
  updateSavingsGoalById,
} from '../services/savingsGoalService.js';

export const createGoal = async (req, res) => {
  const goal = await createSavingsGoal(req.body, req.user.id);
  res.status(201).json({ goal });
};

export const getGoals = (req, res) => {
  res.status(200).json(getUserSavingsGoals(req.user.id));
};

export const updateGoal = async (req, res) => {
  const goal = await updateSavingsGoalById(req.params, req.body, req.user.id);
  res.status(200).json({ goal });
};

export const deleteGoal = async (req, res) => {
  await deleteSavingsGoalById(req.params, req.user.id);
  res.status(200).json({ message: 'Savings goal deleted successfully.' });
};
