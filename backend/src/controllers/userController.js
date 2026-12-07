import {
  deleteUserById,
  getAllUsersService,
  getUserById,
  loginUser as loginUserService,
  registerUser as registerUserService,
  updateOwnProfile,
  updateUserDetails as updateUserService,
} from '../services/userService.js';

export const registerUser = async (req, res) => {
  const user = await registerUserService(req.body);
  res.status(201).json({ message: 'User registered successfully!', user });
};

export const loginUser = async (req, res) => {
  const token = await loginUserService(req.body);
  res.status(200).json({ token });
};

export const getAllUsers = (req, res) => {
  res.status(200).json(getAllUsersService());
};

export const getUser = async (req, res) => {
  const user = await getUserById(req.params);
  res.status(200).json({ user });
};

export const updateUserDetails = async (req, res) => {
  const user = await updateUserService(req.params, req.body);
  res.status(200).json({ message: 'User updated successfully!', user });
};

export const deleteUser = async (req, res) => {
  await deleteUserById(req.params);
  res.status(200).json({ message: 'User deleted successfully!' });
};

export const getOwnProfile = async (req, res) => {
  const user = await getUserById({ id: req.user.id });
  res.status(200).json({ user });
};

export const updateOwnProfileController = async (req, res) => {
  const result = await updateOwnProfile(req.user.id, req.body);
  res.status(200).json({ message: 'Profile updated successfully!', ...result });
};
