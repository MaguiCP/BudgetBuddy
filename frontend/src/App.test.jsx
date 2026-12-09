import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, test, expect, vi } from 'vitest';

import App from './App';
import api from './services/api';

vi.mock('./services/api', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    get: vi.fn(),
    post: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

// GET /user/me answers who is logged in (the cookie itself is invisible to the
// app); every other request stays pending so the pages show their loading state.
let loggedIn = false;
const loginWithValidCookie = () => {
  loggedIn = true;
};

describe('App', () => {
  beforeEach(() => {
    loggedIn = false;
    api.get.mockImplementation((url) => {
      if (url === '/user/me') {
        return loggedIn
          ? Promise.resolve({ data: { user: { id: 1, username: 'maria', role: 'user' } } })
          : Promise.reject({ response: { status: 401 } });
      }
      return new Promise(() => {});
    });
  });

  afterEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  test('renders the authenticated shell and navigation', async () => {
    loginWithValidCookie();
    window.localStorage.setItem('language', 'en');

    render(<App />);

    expect(await screen.findByText('Log out')).toBeInTheDocument();
    expect(screen.getAllByText('BudgetBuddy').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Transactions').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Categories').length).toBeGreaterThan(0);
    expect(screen.getByText('Log out')).toBeInTheDocument();
    // The redirect from / to /dashboard happens one render later.
    expect(await screen.findByText('Loading...')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/transaction/summary', expect.any(Object));
  });

  test('opens the mobile menu, switches language and logs out', async () => {
    loginWithValidCookie();
    window.localStorage.setItem('language', 'en');

    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Menu' }));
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
    expect(api.post).toHaveBeenCalledWith('/user/logout');
  });

  test('redirects visitors to the login page and offers registration', async () => {
    window.localStorage.setItem('language', 'en');

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Português' }));
    fireEvent.click(screen.getByRole('link', { name: 'Criar conta' }));

    expect(screen.getByRole('heading', { name: 'Registar' })).toBeInTheDocument();
  });

  test('redirects visitors away from private pages', async () => {
    window.history.pushState({}, '', '/budgets');

    render(<App />);

    // No saved language: the app starts in Portuguese.
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  test('waits for the session check before choosing a page', () => {
    window.localStorage.setItem('language', 'en');
    api.get.mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading...');
    expect(screen.queryByRole('heading', { name: 'Login' })).not.toBeInTheDocument();
  });
});
