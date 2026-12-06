const transactions = [];

export const addTransaction = (transaction) => {
  transactions.push(transaction);
  return transaction;
};

export const getTransactions = () => transactions;

export const findTransactionById = (id) => transactions.find((transaction) => transaction.id === Number(id));

export const updateTransaction = (id, data) => {
  const index = transactions.findIndex((transaction) => transaction.id === Number(id));
  if (index === -1) return null;
  transactions[index] = { ...transactions[index], ...data };
  return transactions[index];
};

export const deleteTransaction = (id) => {
  const index = transactions.findIndex((transaction) => transaction.id === Number(id));
  if (index === -1) return false;
  transactions.splice(index, 1);
  return true;
};
