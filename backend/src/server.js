import express from 'express';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import path from 'path';
import cors from 'cors';  // Importando o CORS
import userRoutes from './routes/userRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import savingsGoalRoutes from './routes/savingsGoalRoutes.js';
import recurringTransactionRoutes from './routes/recurringTransactionRoutes.js';
import rateLimit from 'express-rate-limit';

dotenv.config();

const app = express();
const frontendBuildPath = path.resolve(process.cwd(), '../frontend/build');

const defaultLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});

// Configuração CORS
app.use(cors({ origin: 'http://localhost:5173' }));

app.use(bodyParser.json());

// Health check for CI and hosting platforms; kept before the rate limiter.
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Limiter global para todas as requisições
app.use(defaultLimiter);

// API Routes
app.use('/api/user', userRoutes);
app.use('/api/category', categoryRoutes);
app.use('/api/transaction', transactionRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/savings-goal', savingsGoalRoutes);
app.use('/api/recurring-transaction', recurringTransactionRoutes);

// Frontend
app.use(express.static(frontendBuildPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendBuildPath, 'index.html'));
});

export default app;
