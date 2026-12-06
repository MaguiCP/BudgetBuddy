import { BadRequestError, NotFoundError } from '../errors.js';
import RecurringTransaction from '../models/RecurringTransaction.js';
import {
  addRecurringTransaction,
  deleteRecurringTransaction,
  findRecurringTransactionById,
  getRecurringTransactions,
  updateRecurringTransaction,
} from '../repositories/recurringTransactionRepository.js';
import { addTransaction } from '../repositories/transactionRepository.js';
import { nextId } from '../utils/id.js';
import {
  validateRecurringTransaction,
  validateRecurringTransactionId,
  validateRecurringTransactionUpdate,
} from '../validation/recurringTransactionValidation.js';

// Moves a date one month ahead on the anchor day, or on the last day of the
// month when that month is shorter (31 Jan -> 28 Feb, instead of 3 Mar).
export const addOneMonth = (value, anchorDay) => {
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(anchorDay ?? date.getUTCDate(), daysInMonth);

  return new Date(Date.UTC(
    year,
    month,
    day,
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  ));
};

const forUser = (id, userId) => {
  const item = findRecurringTransactionById(id);
  return item && item.userId === userId ? item : null;
};

export const createRecurringTransaction = async (data, userId) => {
  const validated = await validateRecurringTransaction(data);
  return addRecurringTransaction(new RecurringTransaction(
    validated.description,
    validated.amount,
    validated.type,
    validated.category,
    validated.frequency,
    validated.nextDate,
    userId,
    validated.active,
  ));
};

export const getUserRecurringTransactions = (userId) => getRecurringTransactions().filter((item) => item.userId === userId);

export const updateRecurringTransactionById = async (idData, data, userId) => {
  const { id } = await validateRecurringTransactionId(idData);
  if (!forUser(id, userId)) throw new NotFoundError('Recurring transaction not found.');
  const validated = await validateRecurringTransactionUpdate(data);
  const changes = validated.nextDate
    ? { ...validated, anchorDay: new Date(validated.nextDate).getUTCDate() }
    : validated;
  return updateRecurringTransaction(id, changes);
};

export const deleteRecurringTransactionById = async (idData, userId) => {
  const { id } = await validateRecurringTransactionId(idData);
  if (!forUser(id, userId) || !deleteRecurringTransaction(id)) throw new NotFoundError('Recurring transaction not found.');
};

export const generateRecurringTransactionById = async (idData, userId) => {
  const { id } = await validateRecurringTransactionId(idData);
  const recurring = forUser(id, userId);
  if (!recurring) throw new NotFoundError('Recurring transaction not found.');
  if (!recurring.active) throw new BadRequestError('Recurring transaction is inactive.');

  const amount = recurring.type === 'expense' ? -Math.abs(recurring.amount) : Math.abs(recurring.amount);
  const transaction = {
    id: nextId(),
    description: recurring.description,
    amount,
    type: recurring.type,
    category: recurring.category,
    date: recurring.nextDate,
    userId,
  };
  addTransaction(transaction);

  const nextDate = addOneMonth(recurring.nextDate, recurring.anchorDay);
  return updateRecurringTransaction(id, { nextDate: nextDate.toISOString() });
};
