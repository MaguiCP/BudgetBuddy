import express from 'express';
import { getAllTransactions, createTransaction, updateTransactionDetails, getTransaction, deleteTransaction, getTransactionReport, getTransactionSummary, getTransactionsByCategory } from '../controllers/transactionController.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import dueRecurringMiddleware from '../middlewares/dueRecurringMiddleware.js';
import { apiLimiter } from '../middlewares/rateLimiters.js';

const router = express.Router();

// Lists and totals first create any recurring transaction that has come due.
router.get('/', apiLimiter, userMiddleware, dueRecurringMiddleware, getAllTransactions);
router.post('/', apiLimiter, userMiddleware, createTransaction);
router.get('/summary', apiLimiter, userMiddleware, dueRecurringMiddleware, getTransactionSummary);
router.get('/by-category', apiLimiter, userMiddleware, dueRecurringMiddleware, getTransactionsByCategory);
router.get('/report', apiLimiter, userMiddleware, dueRecurringMiddleware, getTransactionReport);
router.delete('/:id', apiLimiter, userMiddleware, deleteTransaction);
router.put('/:id', apiLimiter, userMiddleware, updateTransactionDetails);
router.get('/:id', apiLimiter, userMiddleware, getTransaction);

export default router;