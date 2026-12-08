import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { Session } from '../models/Session.js';
import { buildSessionFilter, formatUtcDate } from '../utils/sessionQuery.js';

export async function getCalendarSessions(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { month, startDate, endDate } = req.query as Record<string, string>;
    const filter = buildSessionFilter({ month, startDate, endDate });

    const sessions = await Session.find(filter)
      .sort({ date: 1, serialNumber: 1 })
      .lean();

    const byDate: Record<string, typeof sessions> = {};
    for (const s of sessions) {
      const key = formatUtcDate(s.date);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(s);
    }

    res.json({
      success: true,
      sessions,
      byDate,
    });
  } catch (err) {
    next(err);
  }
}
