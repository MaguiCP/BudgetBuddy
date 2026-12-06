import { asyncHandler } from '../middlewares/errorHandler.js';
import {
  deleteUserById,
  getAllUsersService,
  getUserById,
  loginUser as loginUserService,
  registerUser as registerUserService,
  updateOwnProfile,
  updateUserDetails as updateUserService,
} from '../services/userService.js';

export const registerUser = asyncHandler(async (req, res) => {
  const user = await registerUserService(req.body);
  res.status(201).json({ message: 'User registered successfully!', user });
});

export const loginUser = asyncHandler(async (req, res) => {
  const token = await loginUserService(req.body);
  res.status(200).json({ token });
});

export const getAllUsers = (req, res) => {
  res.status(200).json(getAllUsersService());
};

export const getUser = asyncHandler(async (req, res) => {
  const user = await getUserById(req.params);
  res.status(200).json({ user });
});

export const updateUserDetails = asyncHandler(async (req, res) => {
  const user = await updateUserService(req.params, req.body);
  res.status(200).json({ message: 'User updated successfully!', user });
});

export const deleteUser = asyncHandler(async (req, res) => {
  await deleteUserById(req.params);
  res.status(200).json({ message: 'User deleted successfully!' });
});

export const getOwnProfile = asyncHandler(async (req, res) => {
  const user = await getUserById({ id: req.user.id });
  res.status(200).json({ user });
});

export const updateOwnProfileController = asyncHandler(async (req, res) => {
  const result = await updateOwnProfile(req.user.id, req.body);
  res.status(200).json({ message: 'Profile updated successfully!', ...result });
});
