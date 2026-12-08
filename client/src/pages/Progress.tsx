import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { Download, TrendingUp, BookOpen, Users, Layers } from 'lucide-react';
import { CLASS_OPTIONS, SECTION_OPTIONS } from '../types';
import { progressService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { CountUp } from '../components/ui/CountUp';
import { CardSkeleton } from '../components/ui/LoadingSkeleton';
import { getSessionTypeColor } from '../utils/formatters';

const PIE_COLORS = ['#176BC0', '#06B6D4', '#10B981', '#8B5CF6'];

export function Progress() {
  const { showToast } = useToast();

  const [month, setMonth] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [className, setClassName] = useState('ALL');
  const [section, setSection] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [overview, setOverview] = useState({
    totalSessions: 0,
    totalStrength: 0,
    totalPresent: 0,
    overallAttendanceRate: 0,
  });
  const [classWise, setClassWise] = useState<
    Array<{
      className: string;
      sessions: number;
      totalStrength: number;
      totalPresent: number;
      attendanceRate: number;
    }>
  >([]);
  const [sessionTypes, setSessionTypes] = useState<Array<{ type: string; count: number }>>([]);
  const [topicCoverage, setTopicCoverage] = useState<
    Array<{
      id: string;
      serialNumber: number;
      date: string;
      className: string;
      section: string;
      sessionType: string;
      todaysTopic: string;
      studentsProgress: string;
      present: number;
      totalStrength: number;
    }>
  >([]);
  const [monthlyActivity, setMonthlyActivity] = useState<
    Array<{
      month: string;
      sessions: number;
      attendanceRate: number;
    }>
  >([]);

  const filters = {
    month: month || undefined,
    startDate: month ? undefined : startDate || undefined,
    endDate: month ? undefined : endDate || undefined,
    className,
    section,
  };

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, trendsRes] = await Promise.all([
        progressService.getSummary(filters),
        progressService.getTrends(filters),
      ]);
      setOverview(summaryRes.overview);
      setClassWise(summaryRes.classWise || []);
      setSessionTypes(summaryRes.sessionTypes || []);
      setTopicCoverage(summaryRes.topicCoverage || []);
      setMonthlyActivity(trendsRes.monthlyActivity || []);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load analytics'), 'error');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, startDate, endDate, className, section]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await progressService.downloadPdf(filters);
      showToast('Progress summary PDF exported', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to export progress PDF'), 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Teaching Progress &amp; Analytics</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real database metrics across classes, topics covered, and instructor observations.
          </p>
        </div>

        <button
          onClick={handleExportPdf}
          disabled={exporting}
          className="uiverse-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>{exporting ? 'Generating PDF...' : 'Export Progress PDF'}</span>
        </button>
      </div>

      {/* Filters */}
      <SpotlightCard className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value) {
                setStartDate('');
                setEndDate('');
              }
            }}
            title="Filter by Month"
            className="uiverse-input"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setMonth('');
            }}
            title="Start Date"
            className="uiverse-input"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setMonth('');
            }}
            title="End Date"
            className="uiverse-input"
          />
          <select
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="uiverse-input"
          >
            <option value="ALL">All Classes</option>
            {CLASS_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="uiverse-input"
          >
            <option value="ALL">All Sections</option>
            {SECTION_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </SpotlightCard>

      {/* Overview KPIs */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SpotlightCard className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-400">
                Total Sessions
              </span>
              <Layers className="h-5 w-5 text-sky-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              <CountUp to={overview.totalSessions} />
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-400">
                Overall Attendance
              </span>
              <TrendingUp className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              <CountUp to={overview.overallAttendanceRate} decimals={1} suffix="%" />
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-400">
                Total Present
              </span>
              <Users className="h-5 w-5 text-cyan-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              <CountUp to={overview.totalPresent} />
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-400">
                Topics Taught
              </span>
              <BookOpen className="h-5 w-5 text-violet-400" />
            </div>
            <p className="mt-3 text-3xl font-bold">
              <CountUp to={topicCoverage.length} />
            </p>
          </SpotlightCard>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Class-wise Attendance & Sessions */}
        <SpotlightCard className="p-5 lg:col-span-7">
          <h3 className="text-base font-semibold">Class-Wise Attendance Rate &amp; Sessions</h3>
          <p className="text-xs text-slate-400">
            Attendance % calculated from aggregate class strength and present counts
          </p>
          <div className="mt-4 h-64">
            {classWise.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No data for selected filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classWise}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="className" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#10192B',
                      borderColor: '#233452',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Bar
                    dataKey="attendanceRate"
                    name="Attendance %"
                    fill="#176BC0"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="sessions"
                    name="Sessions"
                    fill="#10B981"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </SpotlightCard>

        {/* Session Type Distribution */}
        <SpotlightCard className="p-5 lg:col-span-5">
          <h3 className="text-base font-semibold">Session Type Distribution</h3>
          <p className="text-xs text-slate-400">
            Regular vs Arrangement vs Remedial vs Supervision
          </p>
          <div className="mt-4 h-64">
            {sessionTypes.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No session types recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sessionTypes}
                    dataKey="count"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={4}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {sessionTypes.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#10192B',
                      borderColor: '#233452',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </SpotlightCard>
      </div>

      {/* Monthly Teaching Activity & Attendance Trend */}
      <SpotlightCard className="p-5">
        <h3 className="text-base font-semibold">Monthly Teaching Activity &amp; Attendance Trend</h3>
        <div className="mt-4 h-64">
          {monthlyActivity.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No monthly trends available yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#10192B',
                    borderColor: '#233452',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="attendanceRate"
                  name="Attendance %"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="sessions"
                  name="Sessions"
                  stroke="#8B5CF6"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </SpotlightCard>

      {/* Topic Coverage & Students' Progress Observations */}
      <SpotlightCard className="p-5 sm:p-6">
        <h3 className="text-base font-semibold">Topic Coverage &amp; Instructor Observations</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Saved curriculum topics and aggregate class progress remarks.
        </p>

        <div className="mt-4 space-y-3">
          {topicCoverage.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No topic coverage records found.
            </p>
          ) : (
            topicCoverage.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-sky-500">#{item.serialNumber}</span>
                    <span className="text-slate-400">{item.date}</span>
                    <span className="font-semibold">
                      {item.className} {item.section}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${getSessionTypeColor(
                        item.sessionType
                      )}`}
                    >
                      {item.sessionType}
                    </span>
                    <span className="text-xs font-semibold text-emerald-500">
                      {item.present}/{item.totalStrength} Present
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-sm font-semibold">{item.todaysTopic}</p>
                {item.studentsProgress && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
                    {item.studentsProgress}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </SpotlightCard>
    </div>
  );
}
