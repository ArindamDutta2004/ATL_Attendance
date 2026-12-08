import { Router } from 'express';
import { getCalendarSessions } from '../controllers/calendarController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/', getCalendarSessions);

export default router;
