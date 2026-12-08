import { Response, NextFunction } from 'express';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { AuthRequest } from '../middleware/auth.js';
import { Session } from '../models/Session.js';
import {
  buildSessionFilter,
  formatUtcDate,
  getTodayIstDateString,
  normalizeDateToUtcDay,
} from '../utils/sessionQuery.js';

interface AggregatedAttendance {
  totalSessions: number;
  totalStrength: number;
  totalPresent: number;
  totalLeave: number;
  totalNotRespond: number;
  totalOnDuty: number;
  totalStaffWard: number;
  attendancePercentage: number;
}

async function computeAggregates(filter: Record<string, any>): Promise<AggregatedAttendance> {
  const [agg] = await Session.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        totalStrength: { $sum: '$attendance.totalStrength' },
        totalPresent: { $sum: '$attendance.todayPresent' },
        totalLeave: { $sum: '$attendance.leave' },
        totalNotRespond: { $sum: '$attendance.notRespond' },
        totalOnDuty: { $sum: '$attendance.onDuty' },
        totalStaffWard: { $sum: '$attendance.staffWard' },
      },
    },
  ]);

  if (!agg) {
    return {
      totalSessions: 0,
      totalStrength: 0,
      totalPresent: 0,
      totalLeave: 0,
      totalNotRespond: 0,
      totalOnDuty: 0,
      totalStaffWard: 0,
      attendancePercentage: 0,
    };
  }

  const attendancePercentage =
    agg.totalStrength > 0
      ? Number(((agg.totalPresent / agg.totalStrength) * 100).toFixed(2))
      : 0;

  return {
    totalSessions: agg.totalSessions,
    totalStrength: agg.totalStrength,
    totalPresent: agg.totalPresent,
    totalLeave: agg.totalLeave,
    totalNotRespond: agg.totalNotRespond,
    totalOnDuty: agg.totalOnDuty,
    totalStaffWard: agg.totalStaffWard,
    attendancePercentage,
  };
}

export async function getAttendanceSummary(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);
    const summary = await computeAggregates(filter);

    const todayIst = getTodayIstDateString();
    const todayStart = normalizeDateToUtcDay(todayIst);
    const todayEnd = new Date(todayStart);
    todayEnd.setUTCHours(23, 59, 59, 999);

    const monthKey = todayIst.slice(0, 7);
    const [yearNum, monthNum] = monthKey.split('-').map(Number);
    const monthStart = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59, 999));

    const [todaysClasses, sessionsThisMonth, recentActivity, recentChartSessions] =
      await Promise.all([
        Session.find({ date: { $gte: todayStart, $lte: todayEnd } })
          .sort({ serialNumber: 1 })
          .lean(),
        Session.countDocuments({ date: { $gte: monthStart, $lte: monthEnd } }),
        Session.find().sort({ createdAt: -1 }).limit(6).lean(),
        Session.find().sort({ date: -1, serialNumber: -1 }).limit(10).lean(),
      ]);

    const chartData = recentChartSessions
      .slice()
      .reverse()
      .map((s) => ({
        label: `#${s.serialNumber} ${s.className.replace('Class ', '')}`,
        date: formatUtcDate(s.date),
        present: s.attendance.todayPresent,
        total: s.attendance.totalStrength,
        rate:
          s.attendance.totalStrength > 0
            ? Number(((s.attendance.todayPresent / s.attendance.totalStrength) * 100).toFixed(1))
            : 0,
      }));

    res.json({
      success: true,
      summary: {
        ...summary,
        sessionsThisMonth,
        todayIst,
      },
      todaysClasses,
      recentActivity,
      chartData,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAttendanceRegister(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);

    const pageNum = Math.max(1, Number(query.page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(query.limit) || 15));

    const [sessions, total, statistics] = await Promise.all([
      Session.find(filter)
        .sort({ date: -1, serialNumber: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Session.countDocuments(filter),
      computeAggregates(filter),
    ]);

    res.json({
      success: true,
      records: sessions,
      statistics,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
}

function describeSelectedScope(query: Record<string, string>): string {
  const parts: string[] = [];
  if (query.month) parts.push(`Month: ${query.month}`);
  else if (query.startDate || query.endDate) {
    parts.push(`Range: ${query.startDate || 'Start'} to ${query.endDate || 'Present'}`);
  } else {
    parts.push('Range: All Recorded Sessions');
  }
  if (query.className && query.className !== 'ALL') parts.push(query.className);
  if (query.section && query.section !== 'ALL') parts.push(query.section);
  if (query.sessionType && query.sessionType !== 'ALL') parts.push(query.sessionType);
  return parts.join(' | ');
}

export async function exportAttendancePdf(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);

    const [sessions, stats] = await Promise.all([
      Session.find(filter).sort({ date: 1, serialNumber: 1 }).lean(),
      computeAggregates(filter),
    ]);

    const instructorName = req.user?.name || 'Arindam Dutta';
    const generatedAtIst = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());

    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 28,
      bufferPages: true,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ATL_Tracker_Attendance_${getTodayIstDateString()}.pdf"`
    );
    doc.pipe(res);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const startX = doc.page.margins.left;

    // Header Banner
    doc
      .rect(startX, 24, pageWidth, 56)
      .fill('#0B1020');
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('ATL TRACKER – Attendance Register', startX + 14, 34);
    doc
      .fillColor('#93C5FD')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `Instructor: ${instructorName}   |   ${describeSelectedScope(query)}   |   Generated: ${generatedAtIst} IST`,
        startX + 14,
        56
      );

    // Summary Strip
    const summaryY = 90;
    const summaryItems = [
      { label: 'Total Sessions', val: String(stats.totalSessions) },
      { label: 'Total Strength', val: String(stats.totalStrength) },
      { label: 'Present', val: String(stats.totalPresent) },
      { label: 'Leave', val: String(stats.totalLeave) },
      { label: 'Not Respond', val: String(stats.totalNotRespond) },
      { label: 'On Duty', val: String(stats.totalOnDuty) },
      { label: 'Staff Ward', val: String(stats.totalStaffWard) },
      { label: 'Attendance %', val: `${stats.attendancePercentage}%` },
    ];
    const boxW = pageWidth / summaryItems.length;
    summaryItems.forEach((item, idx) => {
      const bx = startX + idx * boxW;
      doc
        .rect(bx, summaryY, boxW - 4, 38)
        .fillAndStroke('#F1F5F9', '#CBD5E1');
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(7.5)
        .text(item.label, bx + 6, summaryY + 6, { width: boxW - 14 });
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(item.val, bx + 6, summaryY + 18, { width: boxW - 14 });
    });

    // Table Definition (total width = ~785 on A4 landscape)
    const columns = [
      { key: 'serial', label: 'S.No', width: 32, align: 'center' as const },
      { key: 'date', label: 'Date', width: 60, align: 'left' as const },
      { key: 'period', label: 'Period', width: 42, align: 'center' as const },
      { key: 'timing', label: 'Timing', width: 62, align: 'center' as const },
      { key: 'className', label: 'Class', width: 54, align: 'left' as const },
      { key: 'section', label: 'Sec', width: 46, align: 'left' as const },
      { key: 'type', label: 'Type', width: 62, align: 'left' as const },
      { key: 'total', label: 'Total', width: 34, align: 'right' as const },
      { key: 'present', label: 'Pres.', width: 34, align: 'right' as const },
      { key: 'leave', label: 'Leave', width: 34, align: 'right' as const },
      { key: 'nr', label: 'N/R', width: 32, align: 'right' as const },
      { key: 'od', label: 'O/D', width: 32, align: 'right' as const },
      { key: 'sw', label: 'S/W', width: 32, align: 'right' as const },
      { key: 'topic', label: "Today's Topic", width: pageWidth - 556, align: 'left' as const },
    ];

    const drawTableHeader = (yPos: number) => {
      doc.rect(startX, yPos, pageWidth, 22).fill('#176BC0');
      let cx = startX;
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
      for (const col of columns) {
        doc.text(col.label, cx + 4, yPos + 7, {
          width: col.width - 8,
          align: col.align,
          lineBreak: false,
        });
        cx += col.width;
      }
      return yPos + 22;
    };

    let y = drawTableHeader(138);
    const maxY = doc.page.height - doc.page.margins.bottom - 26;

    if (sessions.length === 0) {
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(10)
        .text('No class sessions matched the selected filters.', startX, y + 18, {
          width: pageWidth,
          align: 'center',
        });
    } else {
      sessions.forEach((s, index) => {
        const topicText = s.todaysTopic || '';
        doc.font('Helvetica').fontSize(8);
        const topicHeight = doc.heightOfString(topicText, {
          width: columns[columns.length - 1].width - 8,
        });
        const rowHeight = Math.max(20, topicHeight + 10);

        if (y + rowHeight > maxY) {
          doc.addPage({ size: 'A4', layout: 'landscape', margin: 28 });
          y = drawTableHeader(doc.page.margins.top);
        }

        const bg = index % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        doc.rect(startX, y, pageWidth, rowHeight).fillAndStroke(bg, '#E2E8F0');

        const timingStr =
          s.startTime && s.endTime ? `${s.startTime}-${s.endTime}` : '—';

        const values = [
          String(s.serialNumber),
          formatUtcDate(s.date),
          s.period,
          timingStr,
          s.className,
          s.section.replace('Section ', 'Sec '),
          s.sessionType,
          String(s.attendance.totalStrength),
          String(s.attendance.todayPresent),
          String(s.attendance.leave),
          String(s.attendance.notRespond),
          String(s.attendance.onDuty),
          String(s.attendance.staffWard),
          topicText,
        ];

        let cx = startX;
        doc.fillColor('#0F172A').font('Helvetica').fontSize(8);
        columns.forEach((col, i) => {
          doc.text(values[i], cx + 4, y + 5, {
            width: col.width - 8,
            align: col.align,
          });
          cx += col.width;
        });

        y += rowHeight;
      });
    }

    // Add page numbers to every page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text(
          `ATL TRACKER – Instructor Workspace   |   Page ${i + 1} of ${range.count}`,
          startX,
          doc.page.height - 22,
          { width: pageWidth, align: 'center' }
        );
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}

export async function exportAttendanceExcel(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);

    const [sessions, stats] = await Promise.all([
      Session.find(filter).sort({ date: 1, serialNumber: 1 }).lean(),
      computeAggregates(filter),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = req.user?.name || 'Arindam Dutta';
    workbook.created = new Date();

    // Sheet 1: Attendance Register
    const sheet1 = workbook.addWorksheet('Attendance Register', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    sheet1.columns = [
      { header: 'Serial No', key: 'serialNumber', width: 11 },
      { header: 'Date', key: 'date', width: 13 },
      { header: 'Period', key: 'period', width: 12 },
      { header: 'Start Time', key: 'startTime', width: 12 },
      { header: 'End Time', key: 'endTime', width: 12 },
      { header: 'Class', key: 'className', width: 12 },
      { header: 'Section', key: 'section', width: 12 },
      { header: 'Session Type', key: 'sessionType', width: 15 },
      { header: 'Total Strength', key: 'totalStrength', width: 15 },
      { header: 'Today Present', key: 'todayPresent', width: 14 },
      { header: 'Leave', key: 'leave', width: 10 },
      { header: 'Not Respond', key: 'notRespond', width: 13 },
      { header: 'On Duty', key: 'onDuty', width: 11 },
      { header: 'Staff Ward', key: 'staffWard', width: 12 },
      { header: "Today's Topic", key: 'todaysTopic', width: 32 },
      { header: 'Topic Description', key: 'topicDescription', width: 42 },
      { header: "Students' Progress", key: 'studentsProgress', width: 42 },
    ];

    const headerRow = sheet1.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF176BC0' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    });

    sessions.forEach((s) => {
      const row = sheet1.addRow({
        serialNumber: s.serialNumber,
        date: new Date(s.date),
        period: s.period,
        startTime: s.startTime || '',
        endTime: s.endTime || '',
        className: s.className,
        section: s.section,
        sessionType: s.sessionType,
        totalStrength: s.attendance.totalStrength,
        todayPresent: s.attendance.todayPresent,
        leave: s.attendance.leave,
        notRespond: s.attendance.notRespond,
        onDuty: s.attendance.onDuty,
        staffWard: s.attendance.staffWard,
        todaysTopic: s.todaysTopic,
        topicDescription: s.topicDescription || '',
        studentsProgress: s.studentsProgress || '',
      });

      row.getCell('date').numFmt = 'yyyy-mm-dd';
      row.eachCell((cell, colNumber) => {
        cell.alignment = {
          vertical: 'top',
          horizontal: colNumber >= 9 && colNumber <= 14 ? 'right' : 'left',
          wrapText: colNumber >= 15,
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });
    });

    if (sessions.length > 0) {
      const lastDataRow = sessions.length + 1;
      const totalsRow = sheet1.addRow({
        serialNumber: 'TOTAL',
        date: '',
        period: '',
        startTime: '',
        endTime: '',
        className: `${sessions.length} Sessions`,
        section: '',
        sessionType: '',
        totalStrength: { formula: `SUM(I2:I${lastDataRow})` },
        todayPresent: { formula: `SUM(J2:J${lastDataRow})` },
        leave: { formula: `SUM(K2:K${lastDataRow})` },
        notRespond: { formula: `SUM(L2:L${lastDataRow})` },
        onDuty: { formula: `SUM(M2:M${lastDataRow})` },
        staffWard: { formula: `SUM(N2:N${lastDataRow})` },
        todaysTopic: '',
        topicDescription: '',
        studentsProgress: '',
      });
      totalsRow.eachCell((cell) => {
        cell.font = { bold: true };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' },
        };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF94A3B8' } },
          bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      });
    }

    sheet1.autoFilter = {
      from: 'A1',
      to: 'Q1',
    };

    // Sheet 2: Attendance Summary
    const sheet2 = workbook.addWorksheet('Attendance Summary');
    sheet2.columns = [
      { header: 'Metric', key: 'metric', width: 30 },
      { header: 'Value', key: 'value', width: 28 },
    ];

    const s2Header = sheet2.getRow(1);
    s2Header.height = 24;
    s2Header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF10192B' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    });

    const summaryRows = [
      ['Instructor Name', req.user?.name || 'Arindam Dutta'],
      ['Filter Scope', describeSelectedScope(query)],
      ['Generated On (IST)', getTodayIstDateString()],
      ['Total Sessions', stats.totalSessions],
      ['Total Strength', stats.totalStrength],
      ['Total Present', stats.totalPresent],
      ['Total Leave', stats.totalLeave],
      ['Total Not Respond', stats.totalNotRespond],
      ['Total On Duty', stats.totalOnDuty],
      ['Total Staff Ward', stats.totalStaffWard],
      ['Attendance Percentage (%)', `${stats.attendancePercentage}%`],
    ];

    summaryRows.forEach(([metric, value]) => {
      const r = sheet2.addRow({ metric, value });
      r.getCell(1).font = { bold: true };
      r.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ATL_Tracker_Attendance_${getTodayIstDateString()}.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
}
