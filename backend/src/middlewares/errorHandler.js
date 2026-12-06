import { AppError } from '../errors.js';

// Express 4 does not catch rejected promises: wrap async handlers so their
// errors reach the error handler below.
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

// Express recognises an error handler by its four arguments.
export const errorHandler = (err, req, res, next) => {
  // A response that already started cannot be changed: let Express close it.
  if (res.headersSent) {
    return next(err);
  }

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
