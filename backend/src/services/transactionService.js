import Transaction, { signedAmount, transactionType } from '../models/Transaction.js';
import { NotFoundError } from '../errors.js';
import {
  addTransaction,
  deleteTransaction,
  findTransactionById,
  findTransactionsByUser,
  updateTransaction,
} from '../repositories/transactionRepository.js';
import { validateReportQuery, validateTransaction, validateTransactionId } from '../validation/transactionValidation.js';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const forUser = (userId) => findTransactionsByUser(userId);

// month is YYYY-MM; category matches case-insensitively; type is income or expense.
const applyFilters = (transactions, { month, category, type } = {}) => transactions.filter((transaction) => (
  (!month || monthKey(transaction.date) === month)
  && (!category || transaction.category?.toLowerCase() === category.toLowerCase())
  && (!type || transaction.type === type)
));

const findOwned = async (idData, userId) => {
  const { id } = await validateTransactionId(idData);
  const transaction = findTransactionById(id);

  if (!transaction || transaction.userId !== userId) {
    throw new NotFoundError('Transaction not found.');
  }

  return transaction;
};

export const listTransactions = (userId, query = {}) => {
  const { page, limit, sort = 'date', order = 'asc' } = query;
  const filtered = applyFilters(forUser(userId), query);

  const direction = order === 'desc' ? -1 : 1;
  // `sort` comes from the URL, so only the two known names are accepted.
  let compare = null;
  if (sort === 'date') compare = (a, b) => new Date(a.date) - new Date(b.date);
  if (sort === 'amount') compare = (a, b) => a.amount - b.amount;
  const sorted = compare ? [...filtered].sort((a, b) => direction * compare(a, b)) : filtered;

  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), MAX_LIMIT) : DEFAULT_LIMIT;
  const safePage = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const start = (safePage - 1) * safeLimit;

  return {
    page: safePage,
    limit: safeLimit,
    totalTransactions: filtered.length,
    totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit)),
    transactions: sorted.slice(start, start + safeLimit),
  };
};

export const createTransaction = async (data, userId) => {
  const validated = await validateTransaction(data);

  return addTransaction(new Transaction(
    validated.description,
    validated.amount,
    validated.category,
    userId,
    validated.date || new Date(),
    validated.type,
  ));
};

export const getTransactionById = (idData, userId) => findOwned(idData, userId);

export const updateTransactionById = async (idData, data, userId) => {
  const existing = await findOwned(idData, userId);
  const validated = await validateTransaction(data);
  const type = validated.type || existing.type || (Number(validated.amount) >= 0 ? 'income' : 'expense');

  return updateTransaction(existing.id, {
    ...validated,
    type,
    amount: signedAmount(validated.amount, type),
  });
};

export const deleteTransactionById = async (idData, userId) => {
  const existing = await findOwned(idData, userId);
  deleteTransaction(existing.id);
};

const totalsByCategory = (transactions, amountOf) => Object.entries(
  transactions.reduce((totals, transaction) => {
    const key = transaction.category || 'Other';
    totals[key] = (totals[key] || 0) + amountOf(transaction);
    return totals;
  }, {}),
).map(([category, total]) => ({ category, total: Number(total) }));

const sumOfType = (transactions, type) => transactions
  .filter((transaction) => transactionType(transaction) === type)
  .reduce((sum, transaction) => sum + Math.abs(Number(transaction.amount)), 0);

export const getSummary = (userId, { month, category } = {}) => {
  const transactions = applyFilters(forUser(userId), { month, category });
  const totalIncome = sumOfType(transactions, 'income');
  const totalExpenses = sumOfType(transactions, 'expense');

  const recentTransactions = [...transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5)
    .map(({ id, description, amount, category: name, type, date }) => ({
      id, description, amount: Number(amount), category: name, type, date,
    }));

  return {
    month: month || null,
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    byCategory: totalsByCategory(transactions, (t) => signedAmount(t.amount, transactionType(t))),
    recentTransactions,
  };
};

// Income, expenses and balance for each of the last `months` months up to `to`
// (YYYY-MM, default the current month), oldest first. Months with no
// transactions are included with zeros, so a chart has no gaps.
export const getReport = async (userId, query = {}) => {
  const { months, to = monthKey(new Date()) } = await validateReportQuery(query);
  const [year, month] = to.split('-').map(Number);

  const rows = new Map();
  for (let i = months - 1; i >= 0; i -= 1) {
    // Date handles the year change: month -3 of 2026 is October 2025.
    const period = monthKey(new Date(year, month - 1 - i, 1));
    rows.set(period, { period, incomeTotal: 0, expenseTotal: 0, balance: 0 });
  }

  forUser(userId).forEach((transaction) => {
    const row = rows.get(monthKey(transaction.date));
    if (!row) return;

    const amount = Math.abs(Number(transaction.amount));
    if (transactionType(transaction) === 'income') {
      row.incomeTotal += amount;
    } else {
      row.expenseTotal += amount;
    }
    row.balance = row.incomeTotal - row.expenseTotal;
  });

  return [...rows.values()];
};
