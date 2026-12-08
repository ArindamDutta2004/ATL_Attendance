import { Response, NextFunction } from 'express';
import PDFDocument from 'pdfkit';
import { AuthRequest } from '../middleware/auth.js';
import { Session } from '../models/Session.js';
import {
  buildSessionFilter,
  formatUtcDate,
  getTodayIstDateString,
} from '../utils/sessionQuery.js';

export async function getProgressSummary(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);

    const sessions = await Session.find(filter).sort({ date: -1, serialNumber: -1 }).lean();

    let totalStrength = 0;
    let totalPresent = 0;
    let totalLeave = 0;
    let totalNotRespond = 0;
    let totalOnDuty = 0;
    let totalStaffWard = 0;

    const classMap = new Map<
      string,
      { className: string; sessions: number; strength: number; present: number }
    >();
    const typeMap = new Map<string, number>();

    for (const s of sessions) {
      totalStrength += s.attendance.totalStrength;
      totalPresent += s.attendance.todayPresent;
      totalLeave += s.attendance.leave;
      totalNotRespond += s.attendance.notRespond;
      totalOnDuty += s.attendance.onDuty;
      totalStaffWard += s.attendance.staffWard;

      const cEntry = classMap.get(s.className) || {
        className: s.className,
        sessions: 0,
        strength: 0,
        present: 0,
      };
      cEntry.sessions += 1;
      cEntry.strength += s.attendance.totalStrength;
      cEntry.present += s.attendance.todayPresent;
      classMap.set(s.className, cEntry);

      typeMap.set(s.sessionType, (typeMap.get(s.sessionType) || 0) + 1);
    }

    const classWise = Array.from(classMap.values()).map((c) => ({
      className: c.className,
      sessions: c.sessions,
      totalStrength: c.strength,
      totalPresent: c.present,
      attendanceRate:
        c.strength > 0 ? Number(((c.present / c.strength) * 100).toFixed(1)) : 0,
    }));

    const sessionTypes = Array.from(typeMap.entries()).map(([type, count]) => ({
      type,
      count,
    }));

    const topicCoverage = sessions.map((s) => ({
      id: s._id,
      serialNumber: s.serialNumber,
      date: formatUtcDate(s.date),
      className: s.className,
      section: s.section,
      sessionType: s.sessionType,
      todaysTopic: s.todaysTopic,
      topicDescription: s.topicDescription,
      studentsProgress: s.studentsProgress,
      present: s.attendance.todayPresent,
      totalStrength: s.attendance.totalStrength,
    }));

    res.json({
      success: true,
      overview: {
        totalSessions: sessions.length,
        totalStrength,
        totalPresent,
        totalLeave,
        totalNotRespond,
        totalOnDuty,
        totalStaffWard,
        overallAttendanceRate:
          totalStrength > 0
            ? Number(((totalPresent / totalStrength) * 100).toFixed(2))
            : 0,
      },
      classWise,
      sessionTypes,
      topicCoverage,
    });
  } catch (err) {
    next(err);
  }
}

export async function getProgressTrends(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);
    const sessions = await Session.find(filter).sort({ date: 1, serialNumber: 1 }).lean();

    const monthlyMap = new Map<
      string,
      { month: string; sessions: number; strength: number; present: number }
    >();

    const sessionTimeline = sessions.map((s) => {
      const dateStr = formatUtcDate(s.date);
      const monthKey = dateStr.slice(0, 7);
      const mEntry = monthlyMap.get(monthKey) || {
        month: monthKey,
        sessions: 0,
        strength: 0,
        present: 0,
      };
      mEntry.sessions += 1;
      mEntry.strength += s.attendance.totalStrength;
      mEntry.present += s.attendance.todayPresent;
      monthlyMap.set(monthKey, mEntry);

      return {
        date: dateStr,
        serialNumber: s.serialNumber,
        label: `#${s.serialNumber} (${dateStr.slice(5)})`,
        className: s.className,
        attendanceRate:
          s.attendance.totalStrength > 0
            ? Number(
                ((s.attendance.todayPresent / s.attendance.totalStrength) * 100).toFixed(1)
              )
            : 0,
        present: s.attendance.todayPresent,
        totalStrength: s.attendance.totalStrength,
      };
    });

    const monthlyActivity = Array.from(monthlyMap.values()).map((m) => ({
      month: m.month,
      sessions: m.sessions,
      totalPresent: m.present,
      totalStrength: m.strength,
      attendanceRate:
        m.strength > 0 ? Number(((m.present / m.strength) * 100).toFixed(1)) : 0,
    }));

    res.json({
      success: true,
      monthlyActivity,
      sessionTimeline,
    });
  } catch (err) {
    next(err);
  }
}

export async function exportProgressPdf(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);
    const sessions = await Session.find(filter).sort({ date: -1, serialNumber: -1 }).lean();

    let totalStrength = 0;
    let totalPresent = 0;
    const classMap = new Map<string, { sessions: number; strength: number; present: number }>();

    for (const s of sessions) {
      totalStrength += s.attendance.totalStrength;
      totalPresent += s.attendance.todayPresent;
      const cur = classMap.get(s.className) || { sessions: 0, strength: 0, present: 0 };
      cur.sessions += 1;
      cur.strength += s.attendance.totalStrength;
      cur.present += s.attendance.todayPresent;
      classMap.set(s.className, cur);
    }

    const overallRate =
      totalStrength > 0 ? ((totalPresent / totalStrength) * 100).toFixed(1) : '0.0';

    const doc = new PDFDocument({ size: 'A4', margin: 36, bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ATL_Tracker_Progress_Report_${getTodayIstDateString()}.pdf"`
    );
    doc.pipe(res);

    doc.rect(36, 32, doc.page.width - 72, 54).fill('#0B1020');
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text('ATL TRACKER – Teaching Progress & Analytics Summary', 48, 42);
    doc
      .fillColor('#93C5FD')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `Instructor: ${req.user?.name || 'Arindam Dutta'}  |  Generated: ${getTodayIstDateString()}  |  Total Sessions: ${sessions.length}  |  Attendance: ${overallRate}%`,
        48,
        64
      );

    doc.moveDown(3);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Class-Wise Summary');
    doc.moveDown(0.5);

    for (const [cls, data] of classMap.entries()) {
      const rate = data.strength > 0 ? ((data.present / data.strength) * 100).toFixed(1) : '0.0';
      doc
        .font('Helvetica')
        .fontSize(10)
        .text(
          `${cls}: ${data.sessions} sessions  |  Present: ${data.present}/${data.strength} (${rate}%)`
        );
    }

    if (classMap.size === 0) {
      doc.font('Helvetica').fontSize(10).text('No sessions recorded for selected filters.');
    }

    doc.moveDown(1.2);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Topics & Instructor Observations');
    doc.moveDown(0.5);

    sessions.slice(0, 40).forEach((s) => {
      if (doc.y > doc.page.height - 90) doc.addPage();
      doc
        .fillColor('#176BC0')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(
          `#${s.serialNumber} | ${formatUtcDate(s.date)} | ${s.className} ${s.section} (${s.sessionType}) — ${s.todaysTopic}`
        );
      if (s.studentsProgress) {
        doc
          .fillColor('#334155')
          .font('Helvetica')
          .fontSize(9)
          .text(`Progress: ${s.studentsProgress}`);
      }
      doc.moveDown(0.5);
    });

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text(`Page ${i + 1} of ${range.count}`, 36, doc.page.height - 26, {
          width: doc.page.width - 72,
          align: 'center',
        });
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}
