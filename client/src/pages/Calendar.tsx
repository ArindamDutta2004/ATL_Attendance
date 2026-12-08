import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Eye,
} from 'lucide-react';
import { calendarService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import type { ClassSession } from '../types';
import {
  formatSessionTiming,
  formatUtcDateDisplay,
  getIstTimeInfo,
  getSessionTypeColor,
  getSessionTypeDotColor,
} from '../utils/formatters';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { SessionDetailModal } from '../components/attendance/SessionDetailModal';

type CalendarViewMode = 'month' | 'week' | 'day';

function toYmd(year: number, monthIndex: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, day));
  return dt.toISOString().slice(0, 10);
}

export function Calendar() {
  const { showToast } = useToast();
  const todayIst = useMemo(() => getIstTimeInfo().isoDateIst, []);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayIst);
  const [cursorDate, setCursorDate] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIst.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  const [byDate, setByDate] = useState<Record<string, ClassSession[]>>({});
  const [loading, setLoading] = useState(true);
  const [viewingSession, setViewingSession] = useState<ClassSession | null>(null);

  const monthKey = `${cursorDate.year}-${String(cursorDate.month + 1).padStart(2, '0')}`;

  const fetchCalendarData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await calendarService.getMonth({ month: monthKey });
      setByDate(res.byDate || {});
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load calendar sessions'), 'error');
    } finally {
      setLoading(false);
    }
  }, [monthKey, showToast]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(cursorDate.year, cursorDate.month, 1)));

  const navigateMonth = (delta: number) => {
    const d = new Date(Date.UTC(cursorDate.year, cursorDate.month + delta, 1));
    setCursorDate({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  };

  const navigateDayOrWeek = (deltaDays: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + deltaDays));
    const nextYmd = next.toISOString().slice(0, 10);
    setSelectedDate(nextYmd);
    setCursorDate({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  const monthGridCells = useMemo(() => {
    const firstDayWeekday = new Date(Date.UTC(cursorDate.year, cursorDate.month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursorDate.year, cursorDate.month + 1, 0)).getUTCDate();

    const cells: Array<{ dateStr: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      const prevDate = new Date(Date.UTC(cursorDate.year, cursorDate.month, 1 - (firstDayWeekday - i)));
      cells.push({
        dateStr: prevDate.toISOString().slice(0, 10),
        day: prevDate.getUTCDate(),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: toYmd(cursorDate.year, cursorDate.month, d),
        day: d,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1];
      const [y, m, d] = last.dateStr.split('-').map(Number);
      const next = new Date(Date.UTC(y, m - 1, d + 1));
      cells.push({
        dateStr: next.toISOString().slice(0, 10),
        day: next.getUTCDate(),
        inMonth: false,
      });
    }
    return cells;
  }, [cursorDate]);

  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const current = new Date(Date.UTC(y, m - 1, d));
    const sundayOffset = current.getUTCDay();
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(Date.UTC(y, m - 1, d - sundayOffset + i));
      return {
        dateStr: dt.toISOString().slice(0, 10),
        dayLabel: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
        dayNum: dt.getUTCDate(),
      };
    });
  }, [selectedDate]);

  const selectedSessions = byDate[selectedDate] || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Teaching Calendar</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monthly, weekly, and daily schedule of recorded ATL class sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#233452] bg-white dark:bg-[#10192B] p-1">
            {(['month', 'week', 'day'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  viewMode === mode
                    ? 'bg-[#176BC0] text-white'
                    : 'text-slate-500 dark:text-slate-300 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <Link
            to={`/attendance?tab=create&date=${selectedDate}`}
            className="uiverse-glow-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Add Session ({selectedDate})</span>
          </Link>
        </div>
      </div>

      {/* Legend & Navigation */}
      <SpotlightCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                viewMode === 'month'
                  ? navigateMonth(-1)
                  : navigateDayOrWeek(viewMode === 'week' ? -7 : -1)
              }
              className="rounded-xl border border-slate-200 dark:border-[#233452] p-2 hover:bg-slate-100 dark:hover:bg-[#10192B]"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="min-w-[170px] text-center text-base font-bold">
              {viewMode === 'day' ? formatUtcDateDisplay(`${selectedDate}T00:00:00Z`) : monthLabel}
            </h2>
            <button
              onClick={() =>
                viewMode === 'month'
                  ? navigateMonth(1)
                  : navigateDayOrWeek(viewMode === 'week' ? 7 : 1)
              }
              className="rounded-xl border border-slate-200 dark:border-[#233452] p-2 hover:bg-slate-100 dark:hover:bg-[#10192B]"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setSelectedDate(todayIst);
                const [y, m] = todayIst.split('-').map(Number);
                setCursorDate({ year: y, month: m - 1 });
              }}
              className="ml-2 rounded-xl border border-[#176BC0]/40 bg-[#176BC0]/15 px-3 py-1.5 text-xs font-semibold text-sky-500 hover:bg-[#176BC0]/25"
            >
              Today
            </button>
          </div>

          {/* Session Type Legend */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {(['Regular', 'Arrangement', 'Remedial', 'Supervision'] as const).map((t) => (
              <div key={t} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${getSessionTypeDotColor(t)}`} />
                <span className="text-slate-500 dark:text-slate-300">{t}</span>
              </div>
            ))}
          </div>
        </div>
      </SpotlightCard>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Calendar View */}
        <SpotlightCard className="p-4 sm:p-5 xl:col-span-8">
          {loading ? (
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[84px] animate-pulse rounded-xl bg-slate-200/60 dark:bg-[#10192B]/80"
                />
              ))}
            </div>
          ) : viewMode === 'month' ? (
            <div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 pb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthGridCells.map((cell) => {
                  const sessions = byDate[cell.dateStr] || [];
                  const isToday = cell.dateStr === todayIst;
                  const isSelected = cell.dateStr === selectedDate;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`min-h-[84px] rounded-xl border p-2 text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#176BC0] bg-[#176BC0]/20 shadow-glow'
                          : isToday
                          ? 'border-cyan-400/60 bg-cyan-500/10'
                          : cell.inMonth
                          ? 'border-slate-200 dark:border-[#233452] bg-slate-50/70 dark:bg-[#10192B]/65 hover:border-[#176BC0]/50'
                          : 'border-transparent bg-transparent opacity-40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isToday ? 'text-cyan-400' : ''
                          }`}
                        >
                          {cell.day}
                        </span>
                        {sessions.length > 0 && (
                          <span className="rounded-md bg-[#176BC0] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {sessions.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap gap-1">
                        {sessions.slice(0, 4).map((s) => (
                          <span
                            key={s._id}
                            className={`h-2 w-2 rounded-full ${getSessionTypeDotColor(
                              s.sessionType
                            )}`}
                            title={`${s.className} - ${s.todaysTopic}`}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'week' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
              {weekDates.map((wd) => {
                const sessions = byDate[wd.dateStr] || [];
                const isSelected = wd.dateStr === selectedDate;
                return (
                  <div
                    key={wd.dateStr}
                    onClick={() => setSelectedDate(wd.dateStr)}
                    className={`cursor-pointer rounded-2xl border p-3 transition ${
                      isSelected
                        ? 'border-[#176BC0] bg-[#176BC0]/15'
                        : 'border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/65'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#233452] pb-2">
                      <span className="text-xs font-semibold text-slate-400">{wd.dayLabel}</span>
                      <span className="text-sm font-bold">{wd.dayNum}</span>
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {sessions.length === 0 ? (
                        <p className="text-[11px] text-slate-500">No sessions</p>
                      ) : (
                        sessions.map((s) => (
                          <div
                            key={s._id}
                            className="rounded-lg bg-[#17243A] p-2 text-[11px] text-slate-200 border border-[#233452]"
                          >
                            <p className="font-semibold text-sky-400">
                              {s.className} {s.section.replace('Section ', '')}
                            </p>
                            <p className="truncate">{s.todaysTopic}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">
                Sessions on {formatUtcDateDisplay(`${selectedDate}T00:00:00Z`)}
              </h3>
              {selectedSessions.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  No ATL sessions recorded for this date.
                </p>
              ) : (
                selectedSessions.map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] p-4"
                  >
                    <div>
                      <p className="text-xs font-bold text-sky-500">
                        #{s.serialNumber} • {s.period}
                        {formatSessionTiming(s.startTime, s.endTime)
                          ? ` (${formatSessionTiming(s.startTime, s.endTime)})`
                          : ''}{' '}
                        • {s.className} {s.section}
                      </p>
                      <p className="mt-1 font-semibold">{s.todaysTopic}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Present: {s.attendance.todayPresent} / {s.attendance.totalStrength}
                      </p>
                    </div>
                    <button
                      onClick={() => setViewingSession(s)}
                      className="rounded-xl bg-[#176BC0]/20 px-3 py-1.5 text-xs font-semibold text-sky-400 hover:bg-[#176BC0] hover:text-white"
                    >
                      View
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </SpotlightCard>

        {/* Right Side Selected Date Panel */}
        <SpotlightCard className="p-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-sky-400" />
              <div>
                <h3 className="text-sm font-bold">
                  {formatUtcDateDisplay(`${selectedDate}T00:00:00Z`)}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedSessions.length} session(s) recorded
                </p>
              </div>
            </div>
            <Link
              to={`/attendance?tab=create&date=${selectedDate}`}
              className="inline-flex items-center gap-1 rounded-xl bg-[#176BC0] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1D7CE0]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {selectedSessions.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-xs text-slate-400">
                  No classes recorded on this date.
                </p>
                <Link
                  to={`/attendance?tab=create&date=${selectedDate}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#176BC0]/40 bg-[#176BC0]/15 px-3.5 py-2 text-xs font-semibold text-sky-400 hover:bg-[#176BC0]/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Session for This Date</span>
                </Link>
              </div>
            ) : (
              selectedSessions.map((s) => (
                <div
                  key={s._id}
                  className="rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/80 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-500">
                      #{s.serialNumber} • {s.period}
                      {formatSessionTiming(s.startTime, s.endTime)
                        ? ` • ${formatSessionTiming(s.startTime, s.endTime)}`
                        : ''}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${getSessionTypeColor(
                        s.sessionType
                      )}`}
                    >
                      {s.sessionType}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    {s.className} — {s.section}
                  </p>
                  <p className="text-sm font-semibold">{s.todaysTopic}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-medium text-emerald-500">
                      Present: {s.attendance.todayPresent}/{s.attendance.totalStrength}
                    </span>
                    <button
                      onClick={() => setViewingSession(s)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Details</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </SpotlightCard>
      </div>

      <SessionDetailModal
        session={viewingSession}
        onClose={() => setViewingSession(null)}
      />
    </div>
  );
}
