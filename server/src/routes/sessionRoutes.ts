import { Router } from 'express';
import {
  createSession,
  deleteSession,
  getNextSerialPreview,
  getSessionById,
  getSessions,
  updateSession,
} from '../controllers/sessionController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImages } from '../middleware/upload.js';

const router = Router();

router.use(requireAuth);

router.get('/next-serial', getNextSerialPreview);
router.post('/', uploadImages.array('photos', 10), createSession);
router.get('/', getSessions);
router.get('/:id', getSessionById);
router.put('/:id', uploadImages.array('photos', 10), updateSession);
router.delete('/:id', deleteSession);

export default router;
