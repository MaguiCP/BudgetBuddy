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
    api.get.mockResolvedValue({
      data: {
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
      },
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
    api.get.mockResolvedValue({ data: emptySummary });

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('No data yet.')).toBeInTheDocument();
    expect(screen.getByText('No transactions yet.')).toBeInTheDocument();
  });

  test('changes month and reloads dashboard data', async () => {
    api.get
      .mockResolvedValueOnce({ data: { ...emptySummary, totalIncome: 1000, totalExpenses: 500, balance: 500 } })
      .mockResolvedValueOnce({ data: { ...emptySummary, totalIncome: 2000, totalExpenses: 800, balance: 1200 } });

    renderWithLanguage(<DashboardPage />);

    await screen.findByText(eur(1000));

    fireEvent.change(screen.getByLabelText('Month'), {
      target: { value: '2026-08' },
    });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);
    });

    expect(api.get).toHaveBeenLastCalledWith('/transaction/summary', {
      params: { month: '2026-08', category: undefined },
    });

    expect(await screen.findByText(eur(2000))).toBeInTheDocument();
    expect(screen.getByText(eur(800))).toBeInTheDocument();
    expect(screen.getByText(eur(1200))).toBeInTheDocument();
  });

  test('shows an error message when the API cannot be reached', async () => {
    api.get.mockRejectedValue(new Error('Network error'));

    renderWithLanguage(<DashboardPage />);

    expect(await screen.findByText('Budget dashboard')).toBeInTheDocument();
    expect(screen.getByText(/Não foi possível contactar o servidor/)).toBeInTheDocument();
  });
});
