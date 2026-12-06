import { describe, test, expect, beforeEach, vi } from 'vitest';

import api, { AUTH_EXPIRED_EVENT, getApiErrorMessage } from './api';

describe('getApiErrorMessage', () => {
  test('explains that the server cannot be reached when there is no response', () => {
    expect(getApiErrorMessage(new Error('Network error'))).toMatch(/Couldn't reach the server/);
  });

  test('prefers the API error field', () => {
    expect(getApiErrorMessage({ response: { data: { error: 'Invalid credentials.' } } })).toBe('Invalid credentials.');
  });

  test('falls back to the API message field', () => {
    expect(getApiErrorMessage({ response: { data: { message: 'Transaction not found.' } } })).toBe('Transaction not found.');
  });

  test('joins validation details', () => {
    const error = { response: { data: { details: [{ message: 'Name is required.' }, {}, { message: 'Type is required.' }] } } };

    expect(getApiErrorMessage(error)).toBe('Name is required. Type is required.');
  });

  test('describes conflicts without a message', () => {
    expect(getApiErrorMessage({ response: { status: 409, data: {} } })).toBe('A record with these details already exists.');
  });

  test('uses the given fallback otherwise', () => {
    expect(getApiErrorMessage({ response: { status: 500, data: {} } }, 'Fallback')).toBe('Fallback');
    expect(getApiErrorMessage({ response: { status: 500 } })).toBe('Something went wrong. Please try again.');
  });
});

describe('api client', () => {
  const runRequestInterceptor = (config) => api.interceptors.request.handlers[0].fulfilled(config);

  beforeEach(() => {
    window.localStorage.clear();
  });

  test('adds the bearer token when the user is logged in', () => {
    window.localStorage.setItem('token', 'abc');

    expect(runRequestInterceptor({ headers: {} }).headers.Authorization).toBe('Bearer abc');
  });

  test('sends no authorization header without a token', () => {
    expect(runRequestInterceptor({ headers: {} }).headers.Authorization).toBeUndefined();
  });
});

describe('expired session handling', () => {
  const runResponseError = (error) => api.interceptors.response.handlers[0].rejected(error);
  const runResponseSuccess = (response) => api.interceptors.response.handlers[0].fulfilled(response);

  beforeEach(() => {
    window.localStorage.clear();
  });

  test('announces an expired session on 401 while logged in', async () => {
    const listener = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, listener);
    window.localStorage.setItem('token', 'abc');
    const error = { response: { status: 401 } };

    await expect(runResponseError(error)).rejects.toBe(error);
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(AUTH_EXPIRED_EVENT, listener);
  });

  test('ignores 401 when logged out (wrong password) and other errors', async () => {
    const listener = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, listener);

    await expect(runResponseError({ response: { status: 401 } })).rejects.toBeDefined();
    window.localStorage.setItem('token', 'abc');
    await expect(runResponseError({ response: { status: 500 } })).rejects.toBeDefined();
    await expect(runResponseError(new Error('Network error'))).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(AUTH_EXPIRED_EVENT, listener);
  });

  test('passes successful responses through', () => {
    const response = { status: 200 };
    expect(runResponseSuccess(response)).toBe(response);
  });
});
