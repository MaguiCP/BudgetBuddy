import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, test, expect, vi } from 'vitest';

import App from './App';
import api from './services/api';

vi.mock('./services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(() => new Promise(() => {})),
    post: vi.fn(),
  },
}));

const loginWithValidToken = () => {
  const tokenPayload = window.btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  window.localStorage.setItem('token', `header.${tokenPayload}.signature`);
};

describe('App', () => {
  afterEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  test('renders the authenticated shell and navigation', () => {
    loginWithValidToken();
    window.localStorage.setItem('language', 'en');

    render(<App />);

    expect(screen.getAllByText('BudgetBuddy').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Transactions').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Categories').length).toBeGreaterThan(0);
    expect(screen.getByText('Log out')).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/transaction/summary', expect.any(Object));
  });

  test('opens the mobile menu, switches language and logs out', () => {
    loginWithValidToken();
    window.localStorage.setItem('language', 'en');

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile account navigation' });
    expect(mobileNav).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Português' })[0]);
    expect(screen.getAllByText('Transações').length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe('pt');

    fireEvent.click(screen.getAllByRole('link', { name: 'Transações' })[1]);
    expect(screen.queryByRole('navigation', { name: 'Mobile account navigation' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Terminar sessão' })[1]);

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  test('redirects visitors to the login page and offers registration', () => {
    window.localStorage.setItem('language', 'en');

    render(<App />);

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Português' }));
    fireEvent.click(screen.getByRole('link', { name: 'Criar conta' }));

    expect(screen.getByRole('heading', { name: 'Registar' })).toBeInTheDocument();
  });

  test('redirects visitors away from private pages', () => {
    window.history.pushState({}, '', '/budgets');

    render(<App />);

    // No saved language: the app starts in Portuguese.
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });
});
