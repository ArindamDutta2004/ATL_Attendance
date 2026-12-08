import { Router } from 'express';
import {
  exportProgressPdf,
  getProgressSummary,
  getProgressTrends,
} from '../controllers/progressController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/summary', getProgressSummary);
router.get('/trends', getProgressTrends);
router.get('/export/pdf', exportProgressPdf);

export default router;
