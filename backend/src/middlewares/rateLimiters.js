import rateLimit from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const baseOptions = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
};

// One shared instance, so every API route draws from the same budget per IP
// instead of each router counting separately.
export const apiLimiter = rateLimit({ ...baseOptions, limit: 300 });

// Only failed logins count, so a user who types the password right is never blocked.
export const loginLimiter = rateLimit({ ...baseOptions, limit: 10, skipSuccessfulRequests: true });

export const registerLimiter = rateLimit({ ...baseOptions, limit: 20 });

// Serving the single-page app reads a file from disk on every unknown path.
export const staticLimiter = rateLimit({ ...baseOptions, limit: 1000 });
