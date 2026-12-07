import {
  createRecurringTransaction,
  deleteRecurringTransactionById,
  generateRecurringTransactionById,
  getUserRecurringTransactions,
  updateRecurringTransactionById,
} from '../services/recurringTransactionService.js';

export const createRecurring = async (req, res) => {
  const recurringTransaction = await createRecurringTransaction(req.body, req.user.id);
  res.status(201).json({ recurringTransaction });
};

export const getRecurring = (req, res) => {
  res.status(200).json(getUserRecurringTransactions(req.user.id));
};

export const updateRecurring = async (req, res) => {
  const recurringTransaction = await updateRecurringTransactionById(req.params, req.body, req.user.id);
  res.status(200).json({ recurringTransaction });
};

export const deleteRecurring = async (req, res) => {
  await deleteRecurringTransactionById(req.params, req.user.id);
  res.status(200).json({ message: 'Recurring transaction deleted successfully.' });
};

export const generateRecurring = async (req, res) => {
  const recurringTransaction = await generateRecurringTransactionById(req.params, req.user.id);
  res.status(201).json({ recurringTransaction });
};
