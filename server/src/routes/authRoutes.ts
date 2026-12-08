import { Router } from 'express';
import {
  changePassword,
  getMe,
  getSystemStatus,
  login,
  logout,
  updateProfile,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImages } from '../middleware/upload.js';

const router = Router();

router.post('/login', login);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);
router.post('/change-password', requireAuth, changePassword);
router.put('/profile', requireAuth, uploadImages.single('profileImage'), updateProfile);
router.get('/system-status', requireAuth, getSystemStatus);

export default router;
