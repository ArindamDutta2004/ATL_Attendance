import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  analyzeAttendance,
  chatWithAssistant,
  generateFieldText,
  generateMonthlyReport,
} from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a moment before trying again.',
  },
});

const router = Router();
router.use(requireAuth);
router.use(aiLimiter);

router.post('/generate', generateFieldText);
router.post('/chat', chatWithAssistant);
router.post('/analyze-attendance', analyzeAttendance);
router.post('/monthly-report', generateMonthlyReport);

export default router;
