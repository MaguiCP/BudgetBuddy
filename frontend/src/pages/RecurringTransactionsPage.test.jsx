import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import RecurringTransactionsPage from './RecurringTransactionsPage';
import api from '../services/api';
import { renderWithLanguage, eur } from '../test/utils';

vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const rent = {
  id: 5,
  description: 'Rent',
  amount: 700,
  type: 'expense',
  category: 'Housing',
  nextDate: '2026-10-01T00:00:00.000Z',
};

const mockFetch = (items) => {
  api.get.mockImplementation((url) => Promise.resolve(
    url === '/category' ? { data: [{ id: 1, name: 'Housing' }] } : { data: items },
  ));
};

describe('RecurringTransactionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  test('shows loading state while data is loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));

    renderWithLanguage(<RecurringTransactionsPage />);

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  test('shows the empty state', async () => {
    mockFetch([]);

    renderWithLanguage(<RecurringTransactionsPage />);

    expect(await screen.findByText('No recurring transactions yet.')).toBeInTheDocument();
    expect(screen.getByText(/created automatically on its date/)).toBeInTheDocument();
  });

  test('shows texts, amounts and dates in Portuguese', async () => {
    mockFetch([rent]);

    renderWithLanguage(<RecurringTransactionsPage />, 'pt');

    expect(await screen.findByRole('heading', { name: 'Transações recorrentes' })).toBeInTheDocument();
    expect(screen.getByText(/criada automaticamente na data prevista/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar agora' })).toBeInTheDocument();
    expect(screen.getByText((text) => text.includes(eur(700, 'pt-PT')) && text.includes('01/10/2026'))).toBeInTheDocument();
  });

  test('creates a recurring transaction', async () => {
    mockFetch([]);
    api.post.mockResolvedValue({});

    renderWithLanguage(<RecurringTransactionsPage />);
    await screen.findByText('No recurring transactions yet.');

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Gym' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Housing' } });
    fireEvent.change(screen.getByLabelText('Next date'), { target: { value: '2026-10-05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/recurring-transaction', {
        description: 'Gym',
        amount: 30,
        type: 'expense',
        category: 'Housing',
        nextDate: '2026-10-05',
      });
    });
  });

  test('edits, cancels and updates a recurring transaction', async () => {
    mockFetch([rent]);
    api.put.mockResolvedValue({});

    renderWithLanguage(<RecurringTransactionsPage />);
    await screen.findByText('Rent');

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Description')).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Next date')).toHaveValue('2026-10-01');
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '750' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/recurring-transaction/5', {
        description: 'Rent',
        amount: 750,
        type: 'expense',
        category: 'Housing',
        nextDate: '2026-10-01',
      });
    });
  });

  test('generates a transaction now', async () => {
    mockFetch([rent]);
    api.post.mockResolvedValue({});

    renderWithLanguage(<RecurringTransactionsPage />);
    await screen.findByText('Rent');

    fireEvent.click(screen.getByRole('button', { name: 'Generate now' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/recurring-transaction/5/generate');
    });
  });

  test('deletes only after confirmation', async () => {
    mockFetch([rent]);
    api.delete.mockResolvedValue({});

    renderWithLanguage(<RecurringTransactionsPage />);
    await screen.findByText('Rent');

    window.confirm.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(api.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/recurring-transaction/5');
    });
  });

  test('shows API errors when an action fails', async () => {
    api.get.mockRejectedValueOnce({ response: { data: { error: 'Unable to load.' } } });

    const { unmount } = renderWithLanguage(<RecurringTransactionsPage />);
    expect(await screen.findByText('Unable to load.')).toBeInTheDocument();
    unmount();

    mockFetch([rent]);
    api.post.mockRejectedValue({ response: { data: { error: 'Action failed.' } } });
    api.delete.mockRejectedValue({ response: { data: { error: 'Delete failed.' } } });

    renderWithLanguage(<RecurringTransactionsPage />);
    await screen.findByText('Rent');

    fireEvent.click(screen.getByRole('button', { name: 'Generate now' }));
    expect(await screen.findByText('Action failed.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Delete failed.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Gym' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Housing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/recurring-transaction', expect.objectContaining({ description: 'Gym' }));
    });
  });
});
