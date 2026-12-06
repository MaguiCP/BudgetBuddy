import express from 'express';
import { getAllTransactions, createTransaction, updateTransactionDetails, getTransaction, deleteTransaction, getFilteredTransactions, getTransactionReport, getTransactionSummary, getTransactionsByCategory } from '../controllers/transactionController.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import { apiLimiter } from '../middlewares/rateLimiters.js';
const router = express.Router();

router.get('/', apiLimiter, userMiddleware, getAllTransactions);
router.post('/', apiLimiter, userMiddleware, createTransaction);
router.get('/category', apiLimiter, userMiddleware, getFilteredTransactions);
router.get('/summary', apiLimiter, userMiddleware, getTransactionSummary);
router.get('/by-category', apiLimiter, userMiddleware, getTransactionsByCategory);
router.get('/report', apiLimiter, userMiddleware, getTransactionReport);
router.delete('/:id', apiLimiter, userMiddleware, deleteTransaction);
router.put('/:id', apiLimiter, userMiddleware, updateTransactionDetails);
router.get('/:id', apiLimiter, userMiddleware, getTransaction);

export default router;