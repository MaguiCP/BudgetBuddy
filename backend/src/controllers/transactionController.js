import {
  createTransaction as createTransactionService,
  deleteTransactionById,
  getReport,
  getSummary,
  getTotalsByCategory,
  getTransactionById,
  listTransactions,
  updateTransactionById,
} from '../services/transactionService.js';

export const getAllTransactions = (req, res) => {
  res.status(200).json(listTransactions(req.user.id, req.query));
};

export const createTransaction = async (req, res) => {
  const transaction = await createTransactionService(req.body, req.user.id);
  res.status(201).json({ message: 'Transaction created successfully!', transaction });
};

export const getTransaction = async (req, res) => {
  const transaction = await getTransactionById(req.params, req.user.id);
  res.status(200).json({ transaction });
};

export const updateTransactionDetails = async (req, res) => {
  const transaction = await updateTransactionById(req.params, req.body, req.user.id);
  res.status(200).json({ message: 'Transaction updated successfully!', transaction });
};

export const deleteTransaction = async (req, res) => {
  await deleteTransactionById(req.params, req.user.id);
  res.status(200).json({ message: 'Transaction deleted successfully!' });
};

export const getTransactionSummary = (req, res) => {
  res.status(200).json(getSummary(req.user.id, req.query));
};

export const getTransactionsByCategory = (req, res) => {
  res.status(200).json(getTotalsByCategory(req.user.id));
};

export const getTransactionReport = (req, res) => {
  res.status(200).json(getReport(req.user.id, req.query.interval));
};
