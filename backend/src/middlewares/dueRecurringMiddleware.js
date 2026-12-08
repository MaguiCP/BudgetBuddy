import { generateDueRecurringTransactions } from '../services/recurringTransactionService.js';

// Before answering a request that shows transactions, budgets or recurring
// transactions, create the recurring transactions whose date has come. The app
// is not always running, so this catches up whenever it is opened, without a
// timer. Must run after userMiddleware, which sets req.user.
const dueRecurringMiddleware = (req, res, next) => {
  generateDueRecurringTransactions(req.user.id);
  next();
};

export default dueRecurringMiddleware;
