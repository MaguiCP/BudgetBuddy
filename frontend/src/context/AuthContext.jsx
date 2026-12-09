import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { AUTH_EXPIRED_EVENT } from '../services/api';

const AuthContext = createContext(null);

// The login token lives in an httpOnly cookie that this code cannot read. The
// app only keeps who is logged in: it asks GET /user/me when it opens, and the
// login and profile responses update it.
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Older versions kept the token in localStorage, where any script could read it.
    window.localStorage.removeItem('token');

    let active = true;
    api.get('/user/me')
      .then((response) => {
        if (active) setUser(response.data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // An expired or invalid cookie makes the API answer 401: back to the login page.
  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expire);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    // The server clears the cookie. If it cannot be reached, the cookie still
    // expires on its own within the hour.
    api.post('/user/logout').catch(() => {});
  }, []);

  const value = useMemo(() => ({ user, checking, setUser, logout }), [user, checking, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }

  return context;
};

export default AuthContext;
