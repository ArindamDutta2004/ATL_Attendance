import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  SECTION_OPTIONS,
  SESSION_TYPE_OPTIONS,
  type AttendanceStatistics,
  type ClassSession,
  type PaginationInfo,
  type SessionFilters,
} from '../types';
import { attendanceService, sessionService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { formatSessionTiming, formatUtcDateDisplay, getSessionTypeColor } from '../utils/formatters';
import { SessionForm } from '../components/attendance/SessionForm';
import { SessionDetailModal } from '../components/attendance/SessionDetailModal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';

type AttendanceTab = 'overview' | 'create' | 'register';

export function Attendance() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialTab = (searchParams.get('tab') as AttendanceTab) || 'register';
  const initialDateParam = searchParams.get('date') || undefined;

  const [activeTab, setActiveTab] = useState<AttendanceTab>(
    ['overview', 'create', 'register'].includes(initialTab) ? initialTab : 'register'
  );
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [viewingSession, setViewingSession] = useState<ClassSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassSession | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Register filters
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [className, setClassName] = useState('ALL');
  const [section, setSection] = useState('ALL');
  const [sessionType, setSessionType] = useState('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [records, setRecords] = useState<ClassSession[]>([]);
  const [statistics, setStatistics] = useState<AttendanceStatistics>({
    totalSessions: 0,
    totalStrength: 0,
    totalPresent: 0,
    totalLeave: 0,
    totalNotRespond: 0,
    totalOnDuty: 0,
    totalStaffWard: 0,
    attendancePercentage: 0,
  });
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as AttendanceTab | null;
    if (tabParam && ['overview', 'create', 'register'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const switchTab = (tab: AttendanceTab) => {
    setActiveTab(tab);
    if (tab !== 'create') {
      setEditingSession(null);
    }
    setSearchParams({ tab });
  };

  const currentFilters: SessionFilters = {
    search: search.trim() || undefined,
    month: month || undefined,
    startDate: month ? undefined : startDate || undefined,
    endDate: month ? undefined : endDate || undefined,
    className,
    section,
    sessionType,
    page,
    limit,
  };

  const fetchRegister = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceService.getRegister(currentFilters);
      setRecords(res.records || []);
      setStatistics(res.statistics);
      setPagination(res.pagination);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load attendance register'), 'error');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, month, startDate, endDate, className, section, sessionType, page, limit]);

  useEffect(() => {
    fetchRegister();
  }, [fetchRegister]);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      await attendanceService.downloadExport(type, currentFilters);
      showToast(`Downloaded ${type.toUpperCase()} attendance register`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, `Failed to export ${type.toUpperCase()}`), 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await sessionService.remove(deleteTarget._id);
      showToast(`Deleted Session #${deleteTarget.serialNumber}`, 'success');
      setDeleteTarget(null);
      fetchRegister();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to delete session'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setMonth('');
    setStartDate('');
    setEndDate('');
    setClassName('ALL');
    setSection('ALL');
    setSessionType('ALL');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Tab Bar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance Module</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create ATL class sessions, verify 6-category attendance, and export official registers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting === 'pdf' ? 'Generating PDF...' : 'Export PDF'}</span>
          </button>

          <button
            onClick={() => handleExport('excel')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{exporting === 'excel' ? 'Generating Excel...' : 'Export Excel'}</span>
          </button>

          <button
            onClick={() => {
              setEditingSession(null);
              switchTab('create');
            }}
            className="uiverse-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Session</span>
          </button>
        </div>
      </div>

      {/* Sub-module Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#233452] pb-3">
        {[
          { id: 'overview' as const, label: 'Attendance Overview' },
          { id: 'create' as const, label: editingSession ? `Edit Session #${editingSession.serialNumber}` : 'Create New Session' },
          { id: 'register' as const, label: 'Attendance Register' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => switchTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-[#176BC0] text-white shadow-glow'
                : 'bg-white dark:bg-[#10192B] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#233452] hover:border-[#176BC0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total Sessions', value: statistics.totalSessions },
              { label: 'Total Strength', value: statistics.totalStrength },
              { label: 'Total Present', value: statistics.totalPresent },
              { label: 'Overall Rate', value: `${statistics.attendancePercentage}%` },
              { label: 'Total Leave', value: statistics.totalLeave },
              { label: 'Total Not Respond', value: statistics.totalNotRespond },
              { label: 'Total On Duty', value: statistics.totalOnDuty },
              { label: 'Total Staff Ward', value: statistics.totalStaffWard },
            ].map((item) => (
              <SpotlightCard key={item.label} className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className="mt-2 text-2xl font-bold">{item.value}</p>
              </SpotlightCard>
            ))}
          </div>

          <SpotlightCard className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#176BC0]/20 text-sky-400">
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold">Ready to record a new ATL session?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every session saves all 6 attendance numbers, teaching logs, and geo-tagged photos.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => switchTab('register')}
                className="rounded-xl border border-slate-300 dark:border-[#233452] px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#10192B]"
              >
                Open Register
              </button>
              <button
                onClick={() => switchTab('create')}
                className="uiverse-glow-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                Create Session
              </button>
            </div>
          </SpotlightCard>
        </div>
      )}

      {/* Tab: Create / Edit Session */}
      {activeTab === 'create' && (
        <SessionForm
          key={editingSession?._id || initialDateParam || 'new'}
          existingSession={editingSession}
          initialDate={initialDateParam}
          onCancel={
            editingSession
              ? () => {
                  setEditingSession(null);
                  switchTab('register');
                }
              : undefined
          }
          onSuccess={() => {
            setEditingSession(null);
            switchTab('register');
            fetchRegister();
          }}
        />
      )}

      {/* Tab: Attendance Register */}
      {activeTab === 'register' && (
        <div className="space-y-5">
          {/* Filters */}
          <SpotlightCard className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Filter className="h-4 w-4 text-sky-400" />
                <span>Filter &amp; Search Attendance Register</span>
              </div>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search serial #, topic, or YYYY-MM-DD"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="uiverse-input pl-9"
                />
              </div>

              <input
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  if (e.target.value) {
                    setStartDate('');
                    setEndDate('');
                  }
                  setPage(1);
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
                  setPage(1);
                }}
                title="From Date"
                className="uiverse-input"
              />

              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setMonth('');
                  setPage(1);
                }}
                title="To Date"
                className="uiverse-input"
              />

              <select
                value={className}
                onChange={(e) => {
                  setClassName(e.target.value);
                  setPage(1);
                }}
                className="uiverse-input"
              >
                <option value="ALL">All Classes</option>
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={section}
                  onChange={(e) => {
                    setSection(e.target.value);
                    setPage(1);
                  }}
                  className="uiverse-input"
                >
                  <option value="ALL">All Sec</option>
                  {SECTION_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replace('Section ', 'Sec ')}
                    </option>
                  ))}
                </select>

                <select
                  value={sessionType}
                  onChange={(e) => {
                    setSessionType(e.target.value);
                    setPage(1);
                  }}
                  className="uiverse-input"
                >
                  <option value="ALL">All Types</option>
                  {SESSION_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </SpotlightCard>

          {/* Filtered Aggregated Statistics Bar */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
            {[
              { label: 'Sessions', val: statistics.totalSessions, color: 'text-sky-400' },
              { label: 'Strength', val: statistics.totalStrength, color: 'text-slate-100' },
              { label: 'Present', val: statistics.totalPresent, color: 'text-emerald-400' },
              { label: 'Leave', val: statistics.totalLeave, color: 'text-amber-400' },
              { label: 'Not Resp.', val: statistics.totalNotRespond, color: 'text-rose-400' },
              { label: 'On Duty', val: statistics.totalOnDuty, color: 'text-cyan-400' },
              { label: 'Staff Ward', val: statistics.totalStaffWard, color: 'text-violet-400' },
              {
                label: 'Attendance %',
                val: `${statistics.attendancePercentage}%`,
                color: 'text-emerald-400',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="uiverse-card px-3.5 py-3 text-center"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {stat.label}
                </p>
                <p className={`mt-1 text-lg font-bold ${stat.color}`}>{stat.val}</p>
              </div>
            ))}
          </div>

          {/* 14-Column Attendance Register Table */}
          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <SpotlightCard className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1160px] text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#10192B] text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-3.5">S.No</th>
                      <th className="px-3 py-3.5">Date</th>
                      <th className="px-3 py-3.5">Period</th>
                      <th className="px-3 py-3.5">Timing</th>
                      <th className="px-3 py-3.5">Class</th>
                      <th className="px-3 py-3.5">Section</th>
                      <th className="px-3 py-3.5">Type</th>
                      <th className="px-2.5 py-3.5 text-right">Strength</th>
                      <th className="px-2.5 py-3.5 text-right">Present</th>
                      <th className="px-2.5 py-3.5 text-right">Leave</th>
                      <th className="px-2.5 py-3.5 text-right">Not Resp.</th>
                      <th className="px-2.5 py-3.5 text-right">On Duty</th>
                      <th className="px-2.5 py-3.5 text-right">Staff Ward</th>
                      <th className="px-3 py-3.5">Today&apos;s Topic</th>
                      <th className="px-3 py-3.5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#233452]">
                    {records.length === 0 ? (
                      <tr>
                        <td
                          colSpan={15}
                          className="px-4 py-12 text-center text-sm text-slate-400"
                        >
                          No attendance records found matching your filters.
                        </td>
                      </tr>
                    ) : (
                      records.map((rec) => (
                        <tr
                          key={rec._id}
                          className="hover:bg-slate-50 dark:hover:bg-[#10192B]/65 transition-colors"
                        >
                          <td className="px-3 py-3 font-bold text-sky-500">
                            #{rec.serialNumber}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {formatUtcDateDisplay(rec.date)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">{rec.period}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-slate-400">
                            {formatSessionTiming(rec.startTime, rec.endTime) || '—'}
                          </td>
                          <td className="px-3 py-3 font-semibold whitespace-nowrap">
                            {rec.className}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">{rec.section}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${getSessionTypeColor(
                                rec.sessionType
                              )}`}
                            >
                              {rec.sessionType}
                            </span>
                          </td>
                          <td className="px-2.5 py-3 text-right font-semibold">
                            {rec.attendance.totalStrength}
                          </td>
                          <td className="px-2.5 py-3 text-right font-bold text-emerald-500">
                            {rec.attendance.todayPresent}
                          </td>
                          <td className="px-2.5 py-3 text-right">{rec.attendance.leave}</td>
                          <td className="px-2.5 py-3 text-right">{rec.attendance.notRespond}</td>
                          <td className="px-2.5 py-3 text-right">{rec.attendance.onDuty}</td>
                          <td className="px-2.5 py-3 text-right">{rec.attendance.staffWard}</td>
                          <td
                            className="px-3 py-3 max-w-[240px] truncate font-medium"
                            title={rec.todaysTopic}
                          >
                            {rec.todaysTopic}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setViewingSession(rec)}
                                className="rounded-lg p-1.5 text-sky-400 hover:bg-sky-500/15"
                                title="View Details"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingSession(rec);
                                  setActiveTab('create');
                                }}
                                className="rounded-lg p-1.5 text-amber-400 hover:bg-amber-500/15"
                                title="Edit Session"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(rec)}
                                className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                                title="Delete Session"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-[#233452] px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span>
                    Showing page <strong>{pagination.page}</strong> of{' '}
                    <strong>{pagination.totalPages}</strong> ({pagination.total} records)
                  </span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-300 dark:border-[#233452] bg-white dark:bg-[#10192B] px-2 py-1 text-xs"
                  >
                    {[10, 15, 25, 50].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} / page
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-[#233452] px-2.5 py-1.5 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-[#10192B]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    const startPage = Math.max(
                      1,
                      Math.min(page - 2, pagination.totalPages - 4)
                    );
                    const pNum = startPage + i;
                    if (pNum > pagination.totalPages) return null;
                    return (
                      <button
                        key={pNum}
                        onClick={() => setPage(pNum)}
                        className={`h-7 w-7 rounded-lg font-semibold ${
                          pNum === page
                            ? 'bg-[#176BC0] text-white'
                            : 'border border-slate-300 dark:border-[#233452] hover:bg-slate-100 dark:hover:bg-[#10192B]'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={page >= pagination.totalPages}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-[#233452] px-2.5 py-1.5 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-[#10192B]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </SpotlightCard>
          )}
        </div>
      )}

      {/* Detail View Modal */}
      <SessionDetailModal
        session={viewingSession}
        onClose={() => setViewingSession(null)}
        onEdit={(s) => {
          setViewingSession(null);
          setEditingSession(s);
          setActiveTab('create');
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete Session #${deleteTarget?.serialNumber}?`}
        description="This permanently removes the attendance record and safely deletes any attached classroom photographs."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
