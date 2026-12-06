import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import SavingsGoalsPage from './SavingsGoalsPage';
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

const holiday = { id: 3, name: 'Holiday', targetAmount: 1000, currentAmount: 250, deadline: '2027-06-01T00:00:00.000Z' };
const laptop = { id: 4, name: 'Laptop', targetAmount: 500, currentAmount: 500, deadline: null };

describe('SavingsGoalsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  test('shows loading state while goals are loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));

    renderWithLanguage(<SavingsGoalsPage />);

    expect(screen.getByText(/^Loading/)).toBeInTheDocument();
  });

  test('shows the empty state', async () => {
    api.get.mockResolvedValue({ data: [] });

    renderWithLanguage(<SavingsGoalsPage />);

    expect(await screen.findByText('No savings goals yet.')).toBeInTheDocument();
  });

  test('shows progress and completed goals', async () => {
    api.get.mockResolvedValue({ data: [holiday, laptop] });

    renderWithLanguage(<SavingsGoalsPage />);

    expect(await screen.findByText('Holiday')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText('Goal completed')).toBeInTheDocument();
  });

  test('creates a goal with default saved amount and no deadline', async () => {
    api.get.mockResolvedValue({ data: [] });
    api.post.mockResolvedValue({});

    renderWithLanguage(<SavingsGoalsPage />);
    await screen.findByText('No savings goals yet.');

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Car' } });
    fireEvent.change(screen.getByLabelText('Target amount'), { target: { value: '3000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/savings-goal', {
        name: 'Car',
        targetAmount: 3000,
        currentAmount: 0,
        deadline: null,
      });
    });
  });

  test('edits, cancels and updates a goal', async () => {
    api.get.mockResolvedValue({ data: [holiday, laptop] });
    api.put.mockResolvedValue({});

    renderWithLanguage(<SavingsGoalsPage />);
    await screen.findByText('Holiday');

    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1]);
    expect(screen.getByLabelText('Deadline')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Description')).toHaveValue('');

    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(screen.getByLabelText('Deadline')).toHaveValue('2027-06-01');
    fireEvent.change(screen.getByLabelText('Already saved'), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update goal' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/savings-goal/3', {
        name: 'Holiday',
        targetAmount: 1000,
        currentAmount: 400,
        deadline: '2027-06-01',
      });
    });
  });

  test('deletes a goal only after confirmation', async () => {
    api.get.mockResolvedValue({ data: [holiday] });
    api.delete.mockResolvedValue({});

    renderWithLanguage(<SavingsGoalsPage />);
    await screen.findByText('Holiday');

    window.confirm.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(api.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/savings-goal/3');
    });
  });

  test('shows API errors when loading, saving or deleting fails', async () => {
    api.get.mockRejectedValueOnce({ response: { data: { error: 'Unable to load goals.' } } });

    const { unmount } = renderWithLanguage(<SavingsGoalsPage />);
    expect(await screen.findByText('Unable to load goals.')).toBeInTheDocument();
    unmount();

    api.get.mockResolvedValue({ data: [holiday] });
    api.post.mockRejectedValue({ response: { data: { error: 'Unable to save goal.' } } });
    api.delete.mockRejectedValue({ response: { data: { error: 'Unable to delete goal.' } } });

    renderWithLanguage(<SavingsGoalsPage />);
    await screen.findByText('Holiday');

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Car' } });
    fireEvent.change(screen.getByLabelText('Target amount'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));
    expect(await screen.findByText('Unable to save goal.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Unable to delete goal.')).toBeInTheDocument();
  });
});
