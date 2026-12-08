import { FilterQuery } from 'mongoose';
import { ISession } from '../models/Session.js';

export interface SessionFilterParams {
  startDate?: string;
  endDate?: string;
  month?: string;
  className?: string;
  section?: string;
  sessionType?: string;
  search?: string;
}

export function normalizeDateToUtcDay(dateInput: string): Date {
  // Expect YYYY-MM-DD or ISO string; preserve calendar date in UTC midnight
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput.trim());
  if (match) {
    const [, y, m, d] = match;
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0));
  }
  const parsed = new Date(dateInput);
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0)
  );
}

export function getTodayIstDateString(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

export function buildSessionFilter(params: SessionFilterParams): FilterQuery<ISession> {
  const filter: FilterQuery<ISession> = {};

  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [year, month] = params.month.split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    filter.date = { $gte: start, $lte: end };
  } else if (params.startDate || params.endDate) {
    const dateRange: { $gte?: Date; $lte?: Date } = {};
    if (params.startDate) {
      dateRange.$gte = normalizeDateToUtcDay(params.startDate);
    }
    if (params.endDate) {
      const end = normalizeDateToUtcDay(params.endDate);
      end.setUTCHours(23, 59, 59, 999);
      dateRange.$lte = end;
    }
    filter.date = dateRange;
  }

  if (params.className && params.className !== 'ALL') {
    filter.className = params.className;
  }

  if (params.section && params.section !== 'ALL') {
    filter.section = params.section;
  }

  if (params.sessionType && params.sessionType !== 'ALL') {
    filter.sessionType = params.sessionType;
  }

  if (params.search && params.search.trim()) {
    const q = params.search.trim();
    const orConditions: FilterQuery<ISession>[] = [
      { todaysTopic: { $regex: escapeRegex(q), $options: 'i' } },
      { topicDescription: { $regex: escapeRegex(q), $options: 'i' } },
      { period: { $regex: escapeRegex(q), $options: 'i' } },
      { className: { $regex: escapeRegex(q), $options: 'i' } },
    ];

    if (/^\d+$/.test(q)) {
      orConditions.push({ serialNumber: Number(q) });
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(q)) {
      const dayStart = normalizeDateToUtcDay(q);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCHours(23, 59, 59, 999);
      orConditions.push({ date: { $gte: dayStart, $lte: dayEnd } });
    }

    filter.$or = orConditions;
  }

  return filter;
}

export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatUtcDate(date: Date | string): string {
  const d = new Date(date);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
