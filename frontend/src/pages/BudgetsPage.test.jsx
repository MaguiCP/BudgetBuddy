import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import BudgetsPage from './BudgetsPage';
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

const categories = [
  { id: 1, name: 'Food', type: 'expense' },
  { id: 2, name: 'Transport', type: 'expense' },
  { id: 3, name: 'Salary', type: 'income' },
];

const mockFetch = ({ budgets = [], byCategory = [] } = {}) => {
  api.get.mockImplementation((url) => {
    if (url === '/budget') return Promise.resolve({ data: budgets });
    if (url === '/category') return Promise.resolve({ data: categories });
    return Promise.resolve({ data: { byCategory } });
  });
};

describe('BudgetsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  test('shows loading state while data is loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));

    renderWithLanguage(<BudgetsPage />);

    expect(screen.getByText(/^Loading/)).toBeInTheDocument();
  });

  test('shows the empty state and only expense categories in the form', async () => {
    mockFetch();

    renderWithLanguage(<BudgetsPage />);

    expect(await screen.findByText('No budgets set for this month.')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Food' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Salary' })).not.toBeInTheDocument();
  });

  test('flags exceeded and nearly used budgets', async () => {
    mockFetch({
      budgets: [
        { id: 1, month: '2026-09', category: 'Food', amount: 100 },
        { id: 2, month: '2026-09', category: 'Transport', amount: 100 },
      ],
      byCategory: [
        { category: 'Food', total: -150 },
        { category: 'Transport', total: -85 },
      ],
    });

    renderWithLanguage(<BudgetsPage />);

    expect(await screen.findByText('Budget exceeded')).toBeInTheDocument();
    expect(screen.getByText('80% of budget used')).toBeInTheDocument();
  });

  test('creates a budget', async () => {
    mockFetch();
    api.post.mockResolvedValue({});

    renderWithLanguage(<BudgetsPage />);
    await screen.findByText('No budgets set for this month.');

    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-09' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Food' } });
    fireEvent.change(screen.getByLabelText('Limit'), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/budget', { month: '2026-09', category: 'Food', amount: 250 });
    });
    expect(api.get).toHaveBeenCalledWith('/budget', { params: { month: '2026-09' } });
  });

  test('edits, cancels and updates a budget', async () => {
    mockFetch({ budgets: [{ id: 7, month: '2026-09', category: 'Food', amount: 100 }] });
    api.put.mockResolvedValue({});

    renderWithLanguage(<BudgetsPage />);
    await screen.findByText('Food', { selector: 'strong' });

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Limit')).toHaveValue(null);

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Limit')).toHaveValue(100);
    fireEvent.change(screen.getByLabelText('Limit'), { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update budget' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/budget/7', { month: '2026-09', category: 'Food', amount: 120 });
    });
  });

  test('deletes a budget after confirmation', async () => {
    mockFetch({ budgets: [{ id: 7, month: '2026-09', category: 'Food', amount: 100 }] });
    api.delete.mockResolvedValue({});

    renderWithLanguage(<BudgetsPage />);
    await screen.findByText('Food', { selector: 'strong' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/budget/7');
    });
  });

  test('does not delete when the confirmation is cancelled', async () => {
    window.confirm.mockReturnValue(false);
    mockFetch({ budgets: [{ id: 7, month: '2026-09', category: 'Food', amount: 100 }] });

    renderWithLanguage(<BudgetsPage />);
    await screen.findByText('Food', { selector: 'strong' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(api.delete).not.toHaveBeenCalled();
  });

  test('shows API errors when loading, saving or deleting fails', async () => {
    api.get.mockRejectedValueOnce({ response: { data: { error: 'Unable to load budgets.' } } });

    const { unmount } = renderWithLanguage(<BudgetsPage />);
    expect(await screen.findByText('Unable to load budgets.')).toBeInTheDocument();
    unmount();

    mockFetch({ budgets: [{ id: 7, month: '2026-09', category: 'Food', amount: 100 }] });
    api.post.mockRejectedValue({ response: { data: { error: 'Budget already exists.' } } });
    api.delete.mockRejectedValue({ response: { data: { error: 'Unable to delete budget.' } } });

    renderWithLanguage(<BudgetsPage />);
    await screen.findByText('Food', { selector: 'strong' });

    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Food' } });
    fireEvent.change(screen.getByLabelText('Limit'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText('Budget already exists.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Unable to delete budget.')).toBeInTheDocument();
  });
});
