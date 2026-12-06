import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import DashboardPage from './DashboardPage';
import api from '../services/api';
import { renderWithLanguage, eur } from '../test/utils';

vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
  },
}));

const userCategories = [
  { id: 1, name: 'Food' },
  { id: 2, name: 'Transport' },
  { id: 3, name: 'Salary' },
];

// Summary responses come from `summaries` in order; /category always returns the user's categories.
const mockApi = (...summaries) => {
  let call = 0;
  api.get.mockImplementation((url) => {
    if (url === '/category') return Promise.resolve({ data: userCategories });
    const data = summaries[Math.min(call, summaries.length - 1)];
    call += 1;
    return data instanceof Error ? Promise.reject(data) : Promise.resolve({ data });
  });
};

const summaryCalls = () => api.get.mock.calls.filter(([url]) => url === '/transaction/summary');

const emptySummary = {
  totalIncome: 0,
  totalExpenses: 0,
  balance: 0,
  byCategory: [],
  recentTransactions: [],
};

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows loading state while dashboard is loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));

    renderWithLanguage(<DashboardPage />);

    expect(screen.getByText('Loading dashboard...')).toBeInTheDocument();
  });

  test('loads and displays dashboard data', async () => {
    mockApi({
        totalIncome: 2500,
        totalExpenses: 1200,
        balance: 1300,
        byCategory: [
          { category: 'Food', total: -300 },
          { category: 'Transport', total: -150 },
        ],
        recentTransactions: [
          { id: 1, description: 'Supermarket', category: 'Food', amount: -50 },
          { id: 2, description: 'Salary', category: 'Salary', amount: 2500 },
        ],
    });

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('Budget dashboard')).toBeInTheDocument();

    expect(screen.getAllByText(eur(2500))).toHaveLength(2);
    expect(screen.getByText(eur(1200))).toBeInTheDocument();
    expect(screen.getByText(eur(1300))).toBeInTheDocument();
    expect(screen.getByText('Supermarket')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Transport' })).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith('/transaction/summary', {
      params: { month: expect.any(String), category: undefined },
    });
  });

  test('shows empty states when there is no category or transaction data', async () => {
    mockApi(emptySummary);

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('No data yet.')).toBeInTheDocument();
    expect(screen.getByText('No transactions yet.')).toBeInTheDocument();
  });

  test('changes month and reloads dashboard data', async () => {
    mockApi(
      { ...emptySummary, totalIncome: 1000, totalExpenses: 500, balance: 500 },
      { ...emptySummary, totalIncome: 2000, totalExpenses: 800, balance: 1200 },
    );

    renderWithLanguage(<DashboardPage />);

    await screen.findByText(eur(1000));

    fireEvent.change(screen.getByLabelText('Month'), {
      target: { value: '2026-08' },
    });

    await waitFor(() => {
      expect(summaryCalls()).toHaveLength(2);
    });

    expect(api.get).toHaveBeenLastCalledWith('/transaction/summary', {
      params: { month: '2026-08', category: undefined },
    });

    expect(await screen.findByText(eur(2000))).toBeInTheDocument();
    expect(screen.getByText(eur(800))).toBeInTheDocument();
    expect(screen.getByText(eur(1200))).toBeInTheDocument();
  });

  test('shows an error message when the API cannot be reached', async () => {
    mockApi(new Error('Network error'));

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('Budget dashboard')).toBeInTheDocument();
    expect(screen.getByText(/Não foi possível contactar o servidor/)).toBeInTheDocument();
  });

  test('keeps every category in the filter after one is selected', async () => {
    mockApi(
      { ...emptySummary, byCategory: [{ category: 'Food', total: -40 }, { category: 'Transport', total: -20 }] },
      { ...emptySummary, byCategory: [{ category: 'Food', total: -40 }] },
    );

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByRole('option', { name: 'Salary' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Food' } });

    await waitFor(() => {
      expect(summaryCalls()).toHaveLength(2);
    });
    expect(screen.getByRole('option', { name: 'Transport' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Salary' })).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith('/transaction/summary', {
      params: { month: expect.any(String), category: 'Food' },
    });
  });

  test('clears a previous error once the data loads', async () => {
    mockApi(new Error('Network error'), emptySummary);

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText(/Não foi possível contactar o servidor/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-08' } });

    await waitFor(() => {
      expect(screen.queryByText(/Não foi possível contactar o servidor/)).not.toBeInTheDocument();
    });
  });

  test('still works when categories cannot be loaded', async () => {
    api.get.mockImplementation((url) => (url === '/category'
      ? Promise.reject(new Error('Network error'))
      : Promise.resolve({ data: emptySummary })));

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('No data yet.')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});
