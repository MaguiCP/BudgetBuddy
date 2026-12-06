import express from 'express';
import rateLimit from 'express-rate-limit';

import { registerUser, loginUser, updateUserDetails, getAllUsers, deleteUser, getUser, getOwnProfile, updateOwnProfileController } from '../controllers/userController.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import adminMiddleware from '../middlewares/adminMiddleware.js';

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
});

router.post('/', registerUser);
router.get('/', userMiddleware, adminMiddleware, getAllUsers);
router.post('/login', loginRateLimiter, loginUser);
router.get('/me', userMiddleware, getOwnProfile);
router.put('/me', userMiddleware, updateOwnProfileController);
router.put('/:id', userMiddleware, adminMiddleware, updateUserDetails);
router.get('/:id', userMiddleware, adminMiddleware, getUser);
router.delete('/:id', userMiddleware, adminMiddleware, deleteUser);

export default router;