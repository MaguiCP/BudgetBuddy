import express from 'express';
import { apiLimiter } from '../middlewares/rateLimiters.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import { createRecurring, getRecurring, updateRecurring, deleteRecurring, generateRecurring } from '../controllers/recurringTransactionController.js';

const router = express.Router();
router.use(apiLimiter, userMiddleware);
router.get('/', getRecurring);
router.post('/', createRecurring);
router.put('/:id', updateRecurring);
router.delete('/:id', deleteRecurring);
router.post('/:id/generate', generateRecurring);
export default router;
