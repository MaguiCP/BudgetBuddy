import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import TransactionsPage from './TransactionsPage';
import api from '../services/api';
import { renderWithLanguage } from '../test/utils';

vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const supermarket = {
  id: 1,
  description: 'Supermarket',
  amount: -50,
  type: 'expense',
  category: 'Food',
  date: '2026-09-01',
};

const categories = [
  { id: 1, name: 'Food' },
  { id: 2, name: 'Salary' },
];

// The page loads transactions and categories together, so mock both per fetch.
const mockFetch = (transactions, categoryList = categories) => {
  api.get.mockImplementation((url) => Promise.resolve(
    url === '/category' ? { data: categoryList } : { data: { transactions } },
  ));
};

const form = () => within(screen.getByRole('heading', { name: /transaction$/ }).closest('section'));

describe('TransactionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  test('shows loading state while data is loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));

    renderWithLanguage(<TransactionsPage />);

    expect(screen.getByText(/^Loading/)).toBeInTheDocument();
  });

  test('loads and displays transactions and categories', async () => {
    mockFetch([supermarket]);

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('Supermarket')).toBeInTheDocument();
    expect(form().getByRole('option', { name: 'Food' })).toBeInTheDocument();
    expect(form().getByRole('option', { name: 'Salary' })).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith('/transaction', { params: { month: '', category: '', type: '' } });
    expect(api.get).toHaveBeenCalledWith('/category');
  });

  test('shows empty state when there are no transactions', async () => {
    mockFetch([]);

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
  });

  test('creates a transaction and reloads the data', async () => {
    mockFetch([]);
    api.post.mockImplementation(() => {
      mockFetch([{ ...supermarket, id: 2, description: 'Lunch', amount: -15.5 }]);
      return Promise.resolve({});
    });

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('No transactions yet.');

    fireEvent.change(form().getByLabelText('Description'), { target: { value: 'Lunch' } });
    fireEvent.change(form().getByLabelText('Amount'), { target: { value: '-15.50' } });
    fireEvent.change(form().getByLabelText('Category'), { target: { value: 'Food' } });
    fireEvent.change(form().getByLabelText('Date'), { target: { value: '2026-09-08' } });
    fireEvent.click(form().getByRole('button', { name: 'Save transaction' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/transaction', {
        description: 'Lunch',
        amount: 15.5,
        type: 'expense',
        category: 'Food',
        date: '2026-09-08',
      });
    });

    expect(await screen.findByText('Lunch')).toBeInTheDocument();
  });

  test('edits a transaction', async () => {
    mockFetch([supermarket]);
    api.put.mockResolvedValue({});

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('Supermarket');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(form().getByLabelText('Amount')).toHaveValue(50);

    fireEvent.change(form().getByLabelText('Description'), { target: { value: 'Groceries' } });
    fireEvent.click(form().getByRole('button', { name: 'Update transaction' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/transaction/1', {
        description: 'Groceries',
        amount: 50,
        type: 'expense',
        category: 'Food',
        date: '2026-09-01',
      });
    });
  });

  test('reloads the list when a filter changes', async () => {
    mockFetch([supermarket]);

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('Supermarket');
    fireEvent.change(screen.getByLabelText('Type', { selector: '#filter-type' }), { target: { value: 'income' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/transaction', { params: { month: '', category: '', type: 'income' } });
    });
  });

  test('deletes a transaction and reloads the data', async () => {
    mockFetch([supermarket]);
    api.delete.mockImplementation(() => {
      mockFetch([]);
      return Promise.resolve({});
    });

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('Supermarket')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/transaction/1');
    });
    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
  });

  test('shows an error when loading data fails', async () => {
    api.get.mockRejectedValue({
      response: { data: { error: 'Unable to load transactions.' } },
    });

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('Unable to load transactions.')).toBeInTheDocument();
  });

  test('shows an error when transaction creation fails', async () => {
    mockFetch([]);
    api.post.mockRejectedValue({
      response: { data: { error: 'Unable to create transaction.' } },
    });

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('No transactions yet.');

    fireEvent.change(form().getByLabelText('Description'), { target: { value: 'Lunch' } });
    fireEvent.change(form().getByLabelText('Amount'), { target: { value: '15' } });
    fireEvent.change(form().getByLabelText('Category'), { target: { value: 'Food' } });
    fireEvent.click(form().getByRole('button', { name: 'Save transaction' }));

    expect(await screen.findByText('Unable to create transaction.')).toBeInTheDocument();
  });

  test('shows an error when transaction deletion fails', async () => {
    mockFetch([supermarket]);
    api.delete.mockRejectedValue({
      response: { data: { error: 'Unable to delete transaction.' } },
    });

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('Supermarket')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Unable to delete transaction.')).toBeInTheDocument();
  });
});
