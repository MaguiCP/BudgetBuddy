const DEV_JWT_SECRET = 'budgetbuddy-dev-secret';
const MIN_SECRET_LENGTH = 32;

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (process.env.NODE_ENV !== 'production') {
    return secret || DEV_JWT_SECRET;
  }

  // In production a missing or weak secret would let anyone forge tokens.
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production.`);
  }

  return secret;
};
