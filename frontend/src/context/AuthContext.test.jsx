import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

import { AuthProvider, useAuth } from './AuthContext';
import { AUTH_EXPIRED_EVENT } from '../services/api';

const tokenExpiringIn = (seconds) => {
  const payload = window.btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }));
  return `header.${payload}.signature`;
};

function TokenProbe() {
  const { token, setToken } = useAuth();
  return (
    <>
      <span data-testid="token">{token}</span>
      <button type="button" onClick={() => setToken('')}>logout</button>
    </>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('keeps a valid token and stores it', () => {
    const token = tokenExpiringIn(3600);
    window.localStorage.setItem('token', token);

    render(<AuthProvider><TokenProbe /></AuthProvider>);

    expect(screen.getByTestId('token')).toHaveTextContent(token);
    expect(window.localStorage.getItem('token')).toBe(token);
  });

  test('removes the token from storage on logout', () => {
    window.localStorage.setItem('token', tokenExpiringIn(3600));

    render(<AuthProvider><TokenProbe /></AuthProvider>);
    act(() => screen.getByRole('button', { name: 'logout' }).click());

    expect(screen.getByTestId('token')).toBeEmptyDOMElement();
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  test('drops an expired token', () => {
    window.localStorage.setItem('token', tokenExpiringIn(-10));

    render(<AuthProvider><TokenProbe /></AuthProvider>);

    expect(screen.getByTestId('token')).toBeEmptyDOMElement();
  });

  test('drops a malformed token', () => {
    window.localStorage.setItem('token', 'not-a-jwt');

    render(<AuthProvider><TokenProbe /></AuthProvider>);

    expect(screen.getByTestId('token')).toBeEmptyDOMElement();
  });

  test('logs out automatically when the token expires', () => {
    vi.useFakeTimers();
    window.localStorage.setItem('token', tokenExpiringIn(60));

    render(<AuthProvider><TokenProbe /></AuthProvider>);
    expect(screen.getByTestId('token')).not.toBeEmptyDOMElement();

    act(() => {
      vi.advanceTimersByTime(61 * 1000);
    });

    expect(screen.getByTestId('token')).toBeEmptyDOMElement();
  });

  test('useAuth fails outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside an AuthProvider');
  });

  test('logs out when the API reports an expired session', () => {
    window.localStorage.setItem('token', tokenExpiringIn(3600));

    render(<AuthProvider><TokenProbe /></AuthProvider>);
    act(() => {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    });

    expect(screen.getByTestId('token')).toBeEmptyDOMElement();
    expect(window.localStorage.getItem('token')).toBeNull();
  });
});
