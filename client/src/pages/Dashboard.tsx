import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { attendanceService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import type { AttendanceStatistics, ClassSession } from '../types';
import {
  formatSessionTiming,
  formatUtcDateDisplay,
  getFirstName,
  getIstTimeInfo,
  getSessionTypeColor,
} from '../utils/formatters';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { CountUp } from '../components/ui/CountUp';
import { BlurText } from '../components/ui/BlurText';
import { CardSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';

export function Dashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  // Dynamic Asia/Kolkata greeting updated automatically on interval
  const [istInfo, setIstInfo] = useState(() => getIstTimeInfo());
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<
    (AttendanceStatistics & { sessionsThisMonth: number; todayIst: string }) | null
  >(null);
  const [todaysClasses, setTodaysClasses] = useState<ClassSession[]>([]);
  const [recentActivity, setRecentActivity] = useState<ClassSession[]>([]);
  const [chartData, setChartData] = useState<
    Array<{ label: string; date: string; present: number; total: number; rate: number }>
  >([]);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setIstInfo(getIstTimeInfo());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await attendanceService.getSummary();
        if (!active) return;
        setSummary(res.summary);
        setTodaysClasses(res.todaysClasses || []);
        setRecentActivity(res.recentActivity || []);
        setChartData(res.chartData || []);
      } catch (err) {
        if (active) showToast(getErrorMessage(err, 'Failed to load dashboard data'), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

  const handleQuickExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      await attendanceService.downloadExport(type);
      showToast(`Exported complete attendance register (${type.toUpperCase()})`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, `Failed to export ${type.toUpperCase()}`), 'error');
    } finally {
      setExporting(null);
    }
  };

  const firstName = getFirstName(user?.name);
  const dynamicGreeting = `${istInfo.greetingPrefix}, ${firstName}!`;

  const kpiCards = [
    {
      title: 'Total Classes / Sessions',
      value: summary?.totalSessions ?? 0,
      decimals: 0,
      suffix: '',
      sub: 'Recorded permanently in Atlas',
      icon: BookOpenCheck,
      accent: 'text-sky-400 bg-[#176BC0]/20 border-[#176BC0]/40',
      spotlight: 'rgba(23, 107, 192, 0.2)',
    },
    {
      title: 'Attendance Rate',
      value: summary?.attendancePercentage ?? 0,
      decimals: 1,
      suffix: '%',
      sub: `${summary?.totalPresent ?? 0} of ${summary?.totalStrength ?? 0} strength`,
      icon: TrendingUp,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/35',
      spotlight: 'rgba(16, 185, 129, 0.18)',
    },
    {
      title: 'Students Reached',
      value: summary?.totalPresent ?? 0,
      decimals: 0,
      suffix: '',
      sub: 'Cumulative students present',
      icon: Users,
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/35',
      spotlight: 'rgba(6, 182, 212, 0.18)',
    },
    {
      title: 'Sessions This Month',
      value: summary?.sessionsThisMonth ?? 0,
      decimals: 0,
      suffix: '',
      sub: `IST Month: ${istInfo.isoMonthIst}`,
      icon: CalendarDays,
      accent: 'text-violet-400 bg-violet-500/15 border-violet-500/35',
      spotlight: 'rgba(139, 92, 246, 0.18)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            <BlurText text={dynamicGreeting} />
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your ATL teaching overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/attendance?tab=create"
            className="uiverse-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>New Session</span>
          </Link>
          <Link
            to="/ai"
            className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:bg-violet-500/20 transition"
          >
            <Sparkles className="h-4 w-4" />
            <span>ATL AI Assistant</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <SpotlightCard
                key={card.title}
                spotlightColor={card.spotlight}
                className="p-5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {card.title}
                    </p>
                    <div className="mt-3 text-3xl font-bold tracking-tight">
                      <CountUp
                        to={card.value}
                        decimals={card.decimals}
                        suffix={card.suffix}
                      />
                    </div>
                  </div>
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
              </SpotlightCard>
            );
          })}
        </div>
      )}

      {/* Middle Row: Today's Classes + Quick Actions + Attendance Trend Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Classes */}
        <SpotlightCard className="p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <div>
              <h2 className="text-base font-semibold">Today&apos;s Classes</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {istInfo.formattedDate}
              </p>
            </div>
            <Link
              to="/attendance?tab=create"
              className="inline-flex items-center gap-1 rounded-xl bg-[#176BC0]/15 px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:bg-[#176BC0]/25"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              <div className="h-16 animate-pulse rounded-xl bg-slate-700/30" />
              <div className="h-16 animate-pulse rounded-xl bg-slate-700/30" />
            </div>
          ) : todaysClasses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#176BC0]/15 text-sky-400">
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
                No classes recorded yet.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Record today&apos;s ATL session to update attendance statistics.
              </p>
              <Link
                to="/attendance?tab=create"
                className="uiverse-glow-btn mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Create Attendance</span>
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {todaysClasses.map((cls) => (
                <div
                  key={cls._id}
                  className="rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-sky-500">
                      #{cls.serialNumber} • {cls.className} {cls.section}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${getSessionTypeColor(
                        cls.sessionType
                      )}`}
                    >
                      {cls.sessionType}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold">{cls.todaysTopic}</p>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {cls.period}
                      {formatSessionTiming(cls.startTime, cls.endTime)
                        ? ` • ${formatSessionTiming(cls.startTime, cls.endTime)}`
                        : ''}
                    </span>
                    <span className="font-semibold text-emerald-500">
                      Present: {cls.attendance.todayPresent} / {cls.attendance.totalStrength}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>

        {/* Compact Attendance Chart + Quick Actions */}
        <div className="space-y-6 lg:col-span-7">
          {/* Quick Actions */}
          <SpotlightCard className="p-5">
            <h2 className="text-base font-semibold">Quick Actions</h2>
            <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link
                to="/attendance?tab=create"
                className="flex flex-col items-start gap-2 rounded-2xl border border-[#176BC0]/40 bg-[#176BC0]/15 p-3.5 text-left transition hover:bg-[#176BC0]/25"
              >
                <Plus className="h-5 w-5 text-sky-400" />
                <span className="text-xs font-semibold">New Session</span>
              </Link>

              <Link
                to="/attendance?tab=register"
                className="flex flex-col items-start gap-2 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 p-3.5 text-left transition hover:bg-cyan-500/20"
              >
                <ClipboardCheck className="h-5 w-5 text-cyan-400" />
                <span className="text-xs font-semibold">Attendance Register</span>
              </Link>

              <button
                type="button"
                onClick={() => handleQuickExport('pdf')}
                disabled={exporting !== null}
                className="flex flex-col items-start gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-left transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <Download className="h-5 w-5 text-emerald-400" />
                <span className="text-xs font-semibold">
                  {exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickExport('excel')}
                disabled={exporting !== null}
                className="flex flex-col items-start gap-2 rounded-2xl border border-violet-500/35 bg-violet-500/10 p-3.5 text-left transition hover:bg-violet-500/20 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-5 w-5 text-violet-400" />
                <span className="text-xs font-semibold">
                  {exporting === 'excel' ? 'Exporting...' : 'Export Excel'}
                </span>
              </button>
            </div>
          </SpotlightCard>

          {/* Attendance Rate Visualization */}
          <SpotlightCard className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Attendance Trend</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calculated from recent saved ATL sessions
                </p>
              </div>
              <Link
                to="/progress"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-500 hover:underline"
              >
                <span>Analytics</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 h-52 w-full">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-300 dark:border-[#233452] text-xs text-slate-400">
                  Save sessions to visualize real attendance trends.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="atlBlueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#176BC0" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#176BC0" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#10192B',
                        borderColor: '#233452',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      name="Attendance %"
                      stroke="#38BDF8"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#atlBlueFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </SpotlightCard>
        </div>
      </div>

      {/* Recent Activity */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <SpotlightCard className="p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <div>
              <h2 className="text-base font-semibold">Recent Activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest saved teaching sessions
              </p>
            </div>
            <Link
              to="/records"
              className="text-xs font-semibold text-sky-500 hover:underline"
            >
              View All Records →
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No saved sessions yet. Create your first session from Attendance!
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#233452] text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Class &amp; Section</th>
                    <th className="py-2.5 pr-4">Topic</th>
                    <th className="py-2.5 pr-4">Session Type</th>
                    <th className="py-2.5 pr-4">Attendance</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-[#233452]/70">
                  {recentActivity.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50 dark:hover:bg-[#10192B]/60">
                      <td className="py-3 pr-4 text-xs font-medium whitespace-nowrap">
                        {formatUtcDateDisplay(item.date)}
                      </td>
                      <td className="py-3 pr-4 font-semibold whitespace-nowrap">
                        {item.className} • {item.section}
                      </td>
                      <td className="py-3 pr-4 max-w-xs truncate">{item.todaysTopic}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${getSessionTypeColor(
                            item.sessionType
                          )}`}
                        >
                          {item.sessionType}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-emerald-500 whitespace-nowrap">
                        {item.attendance.todayPresent} / {item.attendance.totalStrength}
                      </td>
                      <td className="py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Saved
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SpotlightCard>
      )}
    </div>
  );
}
