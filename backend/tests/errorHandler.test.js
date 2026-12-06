import request from 'supertest';
import Joi from 'joi';

import app from '../src/server';
import { asyncHandler, errorHandler } from '../src/middlewares/errorHandler';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../src/errors';

const mockResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('errorHandler', () => {
  it.each([
    [new NotFoundError('Budget not found.'), 404, 'Budget not found.'],
    [new ConflictError('Category already exists.'), 409, 'Category already exists.'],
    [new UnauthorizedError(), 401, 'Unauthorized.'],
    [new ForbiddenError(), 403, 'Forbidden.'],
    [new NotFoundError(), 404, 'Not found.'],
  ])('answers %s with its own status', (error, status, message) => {
    const res = mockResponse();

    errorHandler(error, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ error: message });
  });

  it('answers validation errors with 400', () => {
    const { error } = Joi.object({ name: Joi.string().required() }).validate({});
    const res = mockResponse();

    errorHandler(error, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: '"name" is required' });
  });

  it('hides unexpected errors behind a 500', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockResponse();

    errorHandler(new TypeError('Cannot read properties of undefined'), {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error.' });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('leaves responses that already started to Express', () => {
    const res = { ...mockResponse(), headersSent: true };
    const next = jest.fn();
    const error = new Error('stream broke');

    errorHandler(error, {}, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('passes errors from async handlers to next', async () => {
    const failure = new NotFoundError();
    const next = jest.fn();

    await asyncHandler(async () => { throw failure; })({}, {}, next);

    expect(next).toHaveBeenCalledWith(failure);
  });
});

describe('error responses through the API', () => {
  it('rejects a malformed JSON body with 400', async () => {
    const response = await request(app)
      .post('/api/user/login')
      .set('Content-Type', 'application/json')
      .send('{"username": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid JSON body.' });
  });

  it('rejects requests without a token with a JSON error', async () => {
    const response = await request(app).get('/api/transaction/1');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'No token provided.' });
  });
});
