import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';

import { AuthProvider, useAuth } from './AuthContext';
import api, { AUTH_EXPIRED_EVENT } from '../services/api';

vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const maria = { id: 1, username: 'maria', role: 'user' };

function UserProbe() {
  const { user, checking, logout } = useAuth();
  return (
    <>
      <span data-testid="state">{checking ? 'checking' : user?.username ?? 'logged out'}</span>
      <button type="button" onClick={logout}>logout</button>
    </>
  );
}

const renderProvider = () => render(<AuthProvider><UserProbe /></AuthProvider>);

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    api.post.mockResolvedValue({ data: {} });
  });

  test('asks the server who is logged in when it opens', async () => {
    api.get.mockResolvedValue({ data: { user: maria } });

    renderProvider();

    expect(screen.getByTestId('state')).toHaveTextContent('checking');
    expect(await screen.findByText('maria')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/user/me');
  });

  test('is logged out when there is no valid cookie', async () => {
    api.get.mockRejectedValue({ response: { status: 401 } });

    renderProvider();

    expect(await screen.findByText('logged out')).toBeInTheDocument();
  });

  test('removes a token left in localStorage by an older version', async () => {
    window.localStorage.setItem('token', 'old-token');
    api.get.mockResolvedValue({ data: { user: maria } });

    renderProvider();

    expect(window.localStorage.getItem('token')).toBeNull();
    await screen.findByText('maria');
  });

  test('logs out locally and asks the server to clear the cookie', async () => {
    api.get.mockResolvedValue({ data: { user: maria } });
    api.post.mockRejectedValue(new Error('Network error'));

    renderProvider();
    await screen.findByText('maria');
    act(() => screen.getByRole('button', { name: 'logout' }).click());

    expect(screen.getByTestId('state')).toHaveTextContent('logged out');
    expect(api.post).toHaveBeenCalledWith('/user/logout');
  });

  test('logs out when the API reports an expired session', async () => {
    api.get.mockResolvedValue({ data: { user: maria } });

    renderProvider();
    await screen.findByText('maria');
    act(() => {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    });

    expect(screen.getByTestId('state')).toHaveTextContent('logged out');
  });

  test('ignores the answer if it arrives after unmounting', async () => {
    let answer;
    api.get.mockReturnValue(new Promise((resolve) => { answer = resolve; }));

    const { unmount } = renderProvider();
    unmount();
    answer({ data: { user: maria } });

    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
  });

  test('useAuth fails outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside an AuthProvider');
  });
});
