import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { TOKEN_LIFETIME_SECONDS } from '../config/authCookie.js';
import { getJwtSecret } from '../config/env.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../errors.js';
import User from '../models/User.js';
import {
  addUser,
  deleteUser,
  findUserById,
  findUserByUsername,
  getUsers,
  updateUser,
} from '../repositories/userRepository.js';
import {
  validateUserAdminUpdate,
  validateUserId,
  validateUserLogin,
  validateUserProfile,
  validateUserRegistration,
} from '../validation/userValidation.js';

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  const safeUser = { ...user };
  delete safeUser.password;

  return safeUser;
};

const signToken = (user) => jwt.sign(
  { id: user.id, username: user.username, role: user.role },
  getJwtSecret(),
  { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME_SECONDS }
);

export const registerUser = async (userData) => {
  const validatedUser = await validateUserRegistration(userData);
  const existingUser = findUserByUsername(validatedUser.username);

  if (existingUser) {
    throw new ConflictError('Username already exists.');
  }

  const hashedPassword = await bcrypt.hash(validatedUser.password, 10);
  // New accounts are always regular users; the role is never taken from the request.
  return sanitizeUser(addUser(new User(validatedUser.username, hashedPassword, validatedUser.email, 'user')));
};

export const loginUser = async (credentials) => {
  const validatedCredentials = await validateUserLogin(credentials);
  const user = findUserByUsername(validatedCredentials.username);

  if (!user) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  const isPasswordValid = await bcrypt.compare(validatedCredentials.password, user.password);

  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  const token = signToken(user);

  return { token, user: sanitizeUser(user) };
};

export const getUserById = async (idData) => {
  const { id } = await validateUserId(idData);
  const user = findUserById(id);

  if (!user) {
    throw new NotFoundError('User not found.');
  }

  return sanitizeUser(user);
};

export const getAllUsersService = () => getUsers().map((user) => sanitizeUser(user));

export const updateUserDetails = async (idData, payload) => {
  const { id } = await validateUserId(idData);
  const existingUser = findUserById(id);

  if (!existingUser) {
    throw new NotFoundError('User not found.');
  }

  const validated = await validateUserAdminUpdate(payload);

  if (validated.username) {
    const existingUsername = findUserByUsername(validated.username);

    if (existingUsername && existingUsername.id !== existingUser.id) {
      throw new ConflictError('Username already exists.');
    }
  }

  const updatedUser = { ...existingUser, ...validated };

  if (validated.password) {
    updatedUser.password = await bcrypt.hash(validated.password, 10);
  }

  return sanitizeUser(updateUser(id, updatedUser));
};

export const updateOwnProfile = async (userId, payload) => {
  const validated = await validateUserProfile(payload);
  const existingUser = findUserById(userId);

  if (!existingUser) {
    throw new NotFoundError('User not found.');
  }

  const usernameChanged = validated.username.toLowerCase() !== existingUser.username.toLowerCase();
  const existingUsername = findUserByUsername(validated.username);

  if (usernameChanged && existingUsername && existingUsername.id !== userId) {
    throw new ConflictError('Username already exists.');
  }

  if (validated.password) {
    const passwordMatches = await bcrypt.compare(validated.currentPassword, existingUser.password);
    if (!passwordMatches) {
      throw new BadRequestError('Current password is incorrect.');
    }
  }

  const updatedUser = {
    ...existingUser,
    username: validated.username,
    email: validated.email,
  };

  if (validated.password) {
    updatedUser.password = await bcrypt.hash(validated.password, 10);
  }

  const user = updateUser(userId, updatedUser);
  const token = signToken(user);

  return { user: sanitizeUser(user), token };
};

export const deleteUserById = async (idData) => {
  const { id } = await validateUserId(idData);
  if (!deleteUser(id)) {
    throw new NotFoundError('User not found.');
  }
};

// Used by `npm run create-admin`: there is no way to become admin through the API.
export const promoteToAdmin = (username) => {
  const user = findUserByUsername(String(username ?? '').trim());

  if (!user) {
    throw new NotFoundError(`User "${username}" not found. Create the account in the app first.`);
  }

  if (user.role === 'admin') {
    return { user: sanitizeUser(user), changed: false };
  }

  return { user: sanitizeUser(updateUser(user.id, { role: 'admin' })), changed: true };
};
