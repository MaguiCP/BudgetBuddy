import { NotFoundError } from '../errors.js';
import SavingsGoal from '../models/SavingsGoal.js';
import {
  addSavingsGoal,
  deleteSavingsGoal,
  findSavingsGoalById,
  findSavingsGoalsByUser,
  updateSavingsGoal,
} from '../repositories/savingsGoalRepository.js';
import { validateSavingsGoal, validateSavingsGoalId, validateSavingsGoalUpdate } from '../validation/savingsGoalValidation.js';

const findForUser = (id, userId) => {
  const goal = findSavingsGoalById(id);
  return goal && goal.userId === userId ? goal : null;
};

export const createSavingsGoal = async (data, userId) => {
  const validated = await validateSavingsGoal(data);
  return addSavingsGoal(new SavingsGoal(
    validated.name,
    validated.targetAmount,
    validated.currentAmount,
    validated.deadline,
    userId,
  ));
};

export const getUserSavingsGoals = (userId) => findSavingsGoalsByUser(userId);

export const updateSavingsGoalById = async (idData, data, userId) => {
  const { id } = await validateSavingsGoalId(idData);
  if (!findForUser(id, userId)) throw new NotFoundError('Savings goal not found.');
  const validated = await validateSavingsGoalUpdate(data);
  return updateSavingsGoal(id, validated);
};

export const deleteSavingsGoalById = async (idData, userId) => {
  const { id } = await validateSavingsGoalId(idData);
  if (!findForUser(id, userId) || !deleteSavingsGoal(id)) throw new NotFoundError('Savings goal not found.');
};
