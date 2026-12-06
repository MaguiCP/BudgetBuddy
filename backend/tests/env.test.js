import { getJwtSecret } from '../src/config/env';

describe('getJwtSecret', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('uses a development secret outside production when none is set', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.JWT_SECRET;

    expect(getJwtSecret()).toBe('budgetbuddy-dev-secret');
  });

  it('uses the configured secret when there is one', () => {
    process.env.NODE_ENV = 'development';
    process.env.JWT_SECRET = 'my-local-secret';

    expect(getJwtSecret()).toBe('my-local-secret');
  });

  it('refuses to run in production without a secret', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    expect(() => getJwtSecret()).toThrow(/JWT_SECRET must be set/);
  });

  it('refuses a short secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'too-short';

    expect(() => getJwtSecret()).toThrow(/at least 32 characters/);
  });

  it('accepts a strong secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a'.repeat(32);

    expect(getJwtSecret()).toBe('a'.repeat(32));
  });
});
