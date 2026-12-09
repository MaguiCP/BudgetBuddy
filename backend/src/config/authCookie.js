// The login token travels in an httpOnly cookie: the browser sends it with
// every API request, and scripts on the page cannot read it.
export const AUTH_COOKIE = 'budgetbuddy_token';
export const TOKEN_LIFETIME_SECONDS = 60 * 60;

const cookieOptions = () => ({
  httpOnly: true,
  // Never sent by requests that start on another site (CSRF protection).
  sameSite: 'strict',
  // Only over HTTPS in production; local development runs on plain HTTP.
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
});

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: TOKEN_LIFETIME_SECONDS * 1000 });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
};

// Reads one cookie from the Cookie header ("a=1; b=2"), without a parser package.
export const readCookie = (req, name) => {
  const header = req.headers.cookie;
  if (!header) return undefined;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator !== -1 && part.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return undefined;
      }
    }
  }

  return undefined;
};
