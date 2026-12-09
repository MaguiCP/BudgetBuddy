import jwt from 'jsonwebtoken';
import { AUTH_COOKIE, readCookie } from '../config/authCookie.js';
import { getJwtSecret } from '../config/env.js';
import { findUserById } from '../repositories/userRepository.js';

const userMiddleware = (req, res, next) => {
  // The app sends the cookie; an Authorization: Bearer header still works for
  // curl and the tests. Other sites cannot set that header, so it is CSRF-safe.
  const token = readCookie(req, AUTH_COOKIE) ?? req.headers['authorization']?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided.' });
  }

  jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] }, (err, decoded) => {
    if (err) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    // The token alone is not enough: the account must still exist, and its
    // current role (not the one stored in the token) is what counts.
    const user = findUserById(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  });
};

export default userMiddleware;
