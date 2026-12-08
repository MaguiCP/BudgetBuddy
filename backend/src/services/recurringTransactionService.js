import { inTransaction } from '../db/database.js';
import { BadRequestError, NotFoundError } from '../errors.js';
import RecurringTransaction from '../models/RecurringTransaction.js';
import {
  addRecurringTransaction,
  deleteRecurringTransaction,
  findRecurringTransactionById,
  findRecurringTransactionsByUser,
  updateRecurringTransaction,
} from '../repositories/recurringTransactionRepository.js';
import { addTransaction } from '../repositories/transactionRepository.js';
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

// The transaction a recurring transaction creates on a given date.
const transactionFor = (recurring, date) => ({
  description: recurring.description,
  amount: recurring.type === 'expense' ? -Math.abs(recurring.amount) : Math.abs(recurring.amount),
  type: recurring.type,
  category: recurring.category,
  date,
  userId: recurring.userId,
});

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

export const getUserRecurringTransactions = (userId) => findRecurringTransactionsByUser(userId);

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

  return inTransaction(() => {
    addTransaction(transactionFor(recurring, recurring.nextDate));
    const nextDate = addOneMonth(recurring.nextDate, recurring.anchorDay);
    return updateRecurringTransaction(id, { nextDate: nextDate.toISOString() });
  });
};

// A safety limit: a mistyped year (2006 instead of 2026) must not create
// hundreds of transactions in one go. Anything older is caught up next time.
export const MAX_CATCH_UP = 24;

// Creates the transactions of every active recurring transaction of the user
// whose date has come, each on its own scheduled date, and moves nextDate
// past `now`. Months the app was not opened are caught up one by one.
// Returns how many transactions were created.
export const generateDueRecurringTransactions = (userId, now = new Date()) => inTransaction(() => {
  let created = 0;

  findRecurringTransactionsByUser(userId)
    .filter((recurring) => recurring.active)
    .forEach((recurring) => {
      let due = new Date(recurring.nextDate);
      let count = 0;

      while (due <= now && count < MAX_CATCH_UP) {
        addTransaction(transactionFor(recurring, due.toISOString()));
        due = addOneMonth(due, recurring.anchorDay);
        count += 1;
      }

      if (count > 0) {
        updateRecurringTransaction(recurring.id, { nextDate: due.toISOString() });
        created += count;
      }
    });

  return created;
});
