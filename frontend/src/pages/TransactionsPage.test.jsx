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
const mockFetch = (transactions, categoryList = categories, totalPages = 1) => {
  api.get.mockImplementation((url) => Promise.resolve(
    url === '/category' ? { data: categoryList } : { data: { transactions, totalPages } },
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

    expect(api.get).toHaveBeenCalledWith('/transaction', {
      params: { month: '', category: '', type: '', sort: 'date', order: 'desc', page: 1, limit: 20 },
    });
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
      expect(api.get).toHaveBeenCalledWith('/transaction', {
        params: { month: '', category: '', type: 'income', sort: 'date', order: 'desc', page: 1, limit: 20 },
      });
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

  test('pages through transactions', async () => {
    api.get.mockImplementation((url, config) => {
      if (url === '/category') return Promise.resolve({ data: categories });
      const page = config.params.page;
      return Promise.resolve({
        data: { transactions: [{ ...supermarket, id: page, description: `Item on page ${page}` }], totalPages: 2 },
      });
    });

    renderWithLanguage(<TransactionsPage />);

    expect(await screen.findByText('Item on page 1')).toBeInTheDocument();
    expect(screen.getByText('Page 1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Item on page 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Item on page 1')).toBeInTheDocument();
  });

  test('hides the pager when everything fits on one page', async () => {
    mockFetch([supermarket]);

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('Supermarket');
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  test('goes back a page when the last item of a page is deleted', async () => {
    let deleted = false;
    api.get.mockImplementation((url, config) => {
      if (url === '/category') return Promise.resolve({ data: categories });
      const { page } = config.params;
      if (page === 2 && !deleted) {
        return Promise.resolve({ data: { transactions: [{ ...supermarket, id: 9, description: 'Last one' }], totalPages: 2 } });
      }
      if (page === 2) return Promise.resolve({ data: { transactions: [], totalPages: 1 } });
      return Promise.resolve({ data: { transactions: [{ ...supermarket, description: 'First page item' }], totalPages: deleted ? 1 : 2 } });
    });
    api.delete.mockImplementation(() => {
      deleted = true;
      return Promise.resolve({});
    });

    renderWithLanguage(<TransactionsPage />);

    await screen.findByText('First page item');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Last one');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('First page item')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });
});
