import { Router } from 'express';
import {
  exportAttendanceExcel,
  exportAttendancePdf,
  getAttendanceRegister,
  getAttendanceSummary,
} from '../controllers/attendanceController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', getAttendanceSummary);
router.get('/register', getAttendanceRegister);
router.get('/export/pdf', exportAttendancePdf);
router.get('/export/excel', exportAttendanceExcel);

export default router;
