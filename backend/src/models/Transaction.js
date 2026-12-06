import { nextId } from '../utils/id.js';

// Expenses are stored as negative amounts and income as positive ones.
export const signedAmount = (amount, type) => (type === 'expense' ? -Math.abs(Number(amount)) : Math.abs(Number(amount)));

// Older records may have no type; infer it from the sign of the amount.
export const transactionType = (transaction) => transaction.type || (transaction.amount >= 0 ? 'income' : 'expense');

class Transaction {
  constructor(description, amount, category, userId, date = new Date(), type) {
    this.id = nextId();
    this.category = category;
    this.description = description;
    this.type = type || (Number(amount) >= 0 ? 'income' : 'expense');
    this.amount = signedAmount(amount, this.type);
    this.date = date;
    this.userId = userId;
  }
}

export default Transaction;
