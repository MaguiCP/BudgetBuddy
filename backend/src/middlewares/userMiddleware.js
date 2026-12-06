import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';
import { findUserById } from '../repositories/userRepository.js';

const userMiddleware = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token provided.' });
  }

  jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] }, (err, decoded) => {
    if (err) {
      return res.status(401).json({ message: 'Unauthorized.' });
    }

    // The token alone is not enough: the account must still exist, and its
    // current role (not the one stored in the token) is what counts.
    const user = findUserById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: 'Unauthorized.' });
    }

    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  });
};

export default userMiddleware;
