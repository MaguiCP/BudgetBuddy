import {
  createBudget,
  deleteBudgetById,
  getUserBudgets,
  updateBudgetById,
} from '../services/budgetService.js';

export const createBudgetController = async (req, res) => {
  const budget = await createBudget(req.body, req.user.id);
  res.status(201).json({ budget });
};

export const getBudgetsController = (req, res) => {
  res.status(200).json(getUserBudgets(req.user.id, req.query.month));
};

export const updateBudgetController = async (req, res) => {
  const budget = await updateBudgetById(req.params, req.body, req.user.id);
  res.status(200).json({ budget });
};

export const deleteBudgetController = async (req, res) => {
  await deleteBudgetById(req.params, req.user.id);
  res.status(200).json({ message: 'Budget deleted successfully.' });
};
