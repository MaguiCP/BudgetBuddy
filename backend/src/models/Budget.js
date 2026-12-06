import { nextId } from '../utils/id.js';

class Budget {
  constructor(month, category, amount, userId) {
    this.id = nextId();
    this.month = month;
    this.category = category;
    this.amount = Number(amount);
    this.userId = userId;
    this.createdAt = new Date().toISOString();
  }
}

export default Budget;
