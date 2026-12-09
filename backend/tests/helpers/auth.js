import { AUTH_COOKIE } from '../../src/config/authCookie.js';

// Login and profile updates put the token in a cookie, not in the body. The
// tests read it from Set-Cookie and send it back as a Bearer header.
export const tokenFrom = (response) => {
  const cookie = (response.headers['set-cookie'] ?? []).find((value) => value.startsWith(`${AUTH_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.split(';')[0].slice(AUTH_COOKIE.length + 1)) : undefined;
};
