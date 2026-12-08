import { Router } from 'express';
import {
  deleteGalleryPhoto,
  getGalleryPhotos,
} from '../controllers/galleryController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', getGalleryPhotos);
router.delete('/:id', deleteGalleryPhoto);

export default router;
