import { describe, test, expect, beforeEach } from 'vitest';

import api, { getApiErrorMessage } from './api';

describe('getApiErrorMessage', () => {
  test('explains that the server cannot be reached when there is no response', () => {
    expect(getApiErrorMessage(new Error('Network error'))).toMatch(/Não foi possível contactar o servidor/);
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
    expect(getApiErrorMessage({ response: { status: 409, data: {} } })).toBe('Já existe um registo com estes dados.');
  });

  test('uses the given fallback otherwise', () => {
    expect(getApiErrorMessage({ response: { status: 500, data: {} } }, 'Fallback')).toBe('Fallback');
    expect(getApiErrorMessage({ response: { status: 500 } })).toBe('Ocorreu um erro. Tenta novamente.');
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
