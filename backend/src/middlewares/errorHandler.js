import { AppError } from '../errors.js';

// Express 4 does not catch rejected promises: wrap async handlers so their
// errors reach the error handler below.
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

// eslint-disable-next-line no-unused-vars -- Express needs all four arguments to treat this as an error handler.
export const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message });
  }

  // Joi validation failures
  if (err.isJoi) {
    return res.status(400).json({ error: err.message });
  }

  // Malformed JSON body sent to express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error.' });
};
