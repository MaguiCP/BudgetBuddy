class Budget {
  constructor(month, category, amount, userId) {
    this.month = month;
    this.category = category;
    this.amount = Number(amount);
    this.userId = userId;
    this.createdAt = new Date().toISOString();
  }
}

export default Budget;
