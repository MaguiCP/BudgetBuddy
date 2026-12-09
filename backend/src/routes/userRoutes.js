import express from 'express';
import { registerUser, loginUser, logoutUser, updateUserDetails, getAllUsers, deleteUser, getUser, getOwnProfile, updateOwnProfileController } from '../controllers/userController.js';
import userMiddleware from '../middlewares/userMiddleware.js';
import adminMiddleware from '../middlewares/adminMiddleware.js';
import { apiLimiter, loginLimiter, registerLimiter } from '../middlewares/rateLimiters.js';

const router = express.Router();

router.post('/', registerLimiter, registerUser);
router.get('/', apiLimiter, userMiddleware, adminMiddleware, getAllUsers);
router.post('/login', loginLimiter, loginUser);
// No token needed: it only clears the cookie, so it also works after expiry.
router.post('/logout', apiLimiter, logoutUser);
router.get('/me', apiLimiter, userMiddleware, getOwnProfile);
router.put('/me', apiLimiter, userMiddleware, updateOwnProfileController);
router.put('/:id', apiLimiter, userMiddleware, adminMiddleware, updateUserDetails);
router.get('/:id', apiLimiter, userMiddleware, adminMiddleware, getUser);
router.delete('/:id', apiLimiter, userMiddleware, adminMiddleware, deleteUser);

export default router;