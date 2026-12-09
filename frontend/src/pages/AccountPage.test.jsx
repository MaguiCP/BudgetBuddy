import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import AccountPage from './AccountPage';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { renderWithLanguage } from '../test/utils';

vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('AccountPage', () => {
  const setUser = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ setUser });
    api.get.mockResolvedValue({ data: { user: { username: 'maria', email: 'maria@example.com' } } });
  });

  test('shows loading state and then the profile', async () => {
    renderWithLanguage(<AccountPage />);

    expect(screen.getByText('Loading account...')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('maria')).toBeInTheDocument();
    expect(screen.getByDisplayValue('maria@example.com')).toBeInTheDocument();
  });

  test('shows an error when the profile cannot be loaded', async () => {
    api.get.mockRejectedValue({ response: { data: { error: 'User not found.' } } });

    renderWithLanguage(<AccountPage />);

    expect(await screen.findByText('User not found.')).toBeInTheDocument();
  });

  test('updates profile details and the logged-in user', async () => {
    api.put.mockResolvedValue({ data: { user: { username: 'mariana' } } });

    renderWithLanguage(<AccountPage />);
    await screen.findByDisplayValue('maria');

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'mariana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/user/me', { username: 'mariana', email: 'maria@example.com' });
    });
    expect(setUser).toHaveBeenCalledWith({ username: 'mariana' });
    expect(await screen.findByText('Account details updated.')).toBeInTheDocument();
  });

  test('shows an error when the profile update fails', async () => {
    api.put.mockRejectedValue({ response: { data: { error: 'Username already exists.' } } });

    renderWithLanguage(<AccountPage />);
    await screen.findByDisplayValue('maria');

    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

    expect(await screen.findByText('Username already exists.')).toBeInTheDocument();
  });

  const fillPasswordForm = (password, confirmPassword) => {
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'old-password' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: password } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirmPassword } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
  };

  test('rejects mismatched new passwords without calling the API', async () => {
    renderWithLanguage(<AccountPage />);
    await screen.findByDisplayValue('maria');

    fillPasswordForm('new-password-1', 'new-password-2');

    expect(await screen.findByText('The new passwords do not match.')).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  test('changes the password', async () => {
    api.put.mockResolvedValue({ data: { user: { username: 'maria' } } });

    renderWithLanguage(<AccountPage />);
    await screen.findByDisplayValue('maria');

    fillPasswordForm('new-password-1', 'new-password-1');

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/user/me', {
        username: 'maria',
        email: 'maria@example.com',
        currentPassword: 'old-password',
        password: 'new-password-1',
      });
    });
    expect(setUser).toHaveBeenCalledWith({ username: 'maria' });
    expect(await screen.findByText('Password changed successfully.')).toBeInTheDocument();
  });

  test('shows an error when the password change fails', async () => {
    api.put.mockRejectedValue({ response: { data: { error: 'Current password is incorrect.' } } });

    renderWithLanguage(<AccountPage />);
    await screen.findByDisplayValue('maria');

    fillPasswordForm('new-password-1', 'new-password-1');

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
  });
});
