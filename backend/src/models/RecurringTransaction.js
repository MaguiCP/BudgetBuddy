import { nextId } from '../utils/id.js';

class RecurringTransaction {
  constructor(description, amount, type, category, frequency, nextDate, userId, active = true) {
    this.id = nextId();
    this.description = description;
    this.amount = Number(amount);
    this.type = type;
    this.category = category;
    this.frequency = frequency || 'monthly';
    this.nextDate = nextDate;
    // Day of the month the transaction is due, kept so that 31 Jan -> 28 Feb -> 31 Mar.
    this.anchorDay = new Date(nextDate).getUTCDate();
    this.userId = userId;
    this.active = active;
    this.createdAt = new Date().toISOString();
  }
}

export default RecurringTransaction;
