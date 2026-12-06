import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import cors from 'cors';
import userRoutes from './routes/userRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import savingsGoalRoutes from './routes/savingsGoalRoutes.js';
import recurringTransactionRoutes from './routes/recurringTransactionRoutes.js';
import { staticLimiter } from './middlewares/rateLimiters.js';
import { errorHandler } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();

// Vite writes the production build to frontend/dist. `npm start` runs from the
// backend folder, so the default resolves next to it; FRONTEND_DIST overrides it.
const frontendDistPath = process.env.FRONTEND_DIST || path.resolve(process.cwd(), '../frontend/dist');

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// API routes (each router applies the API rate limiter itself)
app.use('/api/user', userRoutes);
app.use('/api/category', categoryRoutes);
app.use('/api/transaction', transactionRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/savings-goal', savingsGoalRoutes);
app.use('/api/recurring-transaction', recurringTransactionRoutes);

// Unknown API paths get a JSON 404 instead of the frontend page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// Turns errors thrown by any API route into a JSON response with the right status.
app.use('/api', errorHandler);

// Frontend: static assets are not rate limited; the page fallback is.
app.use(express.static(frontendDistPath));
app.get('*', staticLimiter, (req, res) => {
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

export default app;
