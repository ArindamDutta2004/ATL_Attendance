import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Eye,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  SECTION_OPTIONS,
  SESSION_TYPE_OPTIONS,
  type ClassSession,
  type PaginationInfo,
} from '../types';
import { sessionService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { formatSessionTiming, formatUtcDateDisplay, getSessionTypeColor } from '../utils/formatters';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { SessionDetailModal } from '../components/attendance/SessionDetailModal';
import { SessionForm } from '../components/attendance/SessionForm';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { CardSkeleton } from '../components/ui/LoadingSkeleton';

export function ClassRecords() {
  const { showToast } = useToast();

  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [search, setSearch] = useState('');
  const [className, setClassName] = useState('ALL');
  const [section, setSection] = useState('ALL');
  const [sessionType, setSessionType] = useState('ALL');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);

  const [viewingSession, setViewingSession] = useState<ClassSession | null>(null);
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassSession | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sessionService.list({
        search: search.trim() || undefined,
        className,
        section,
        sessionType,
        sortBy,
        sortOrder,
        page,
        limit: 12,
      });
      setSessions(res.sessions || []);
      setPagination(res.pagination);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load class records'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, className, section, sessionType, sortBy, sortOrder, page, showToast]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await sessionService.remove(deleteTarget._id);
      showToast(`Deleted Session #${deleteTarget.serialNumber}`, 'success');
      setDeleteTarget(null);
      fetchSessions();
    } catch (err) {
      showToast(getErrorMessage(err, 'Delete failed'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (editingSession) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              Edit Session #{editingSession.serialNumber}
            </h1>
            <p className="text-sm text-slate-400">
              Update attendance, teaching notes, or classroom photographs.
            </p>
          </div>
          <button
            onClick={() => setEditingSession(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-[#233452] px-4 py-2 text-xs font-semibold"
          >
            <X className="h-4 w-4" />
            <span>Back to Records</span>
          </button>
        </div>

        <SessionForm
          existingSession={editingSession}
          onCancel={() => setEditingSession(null)}
          onSuccess={() => {
            setEditingSession(null);
            fetchSessions();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Class Records</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Complete history of saved ATL sessions, teaching observations, and attachments.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#233452] bg-white dark:bg-[#10192B] p-1">
          <button
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'cards' ? 'bg-[#176BC0] text-white' : 'text-slate-400'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Cards</span>
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'table' ? 'bg-[#176BC0] text-white' : 'text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <SpotlightCard className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search topic, serial no, or YYYY-MM-DD"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="uiverse-input pl-9"
            />
          </div>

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

          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setPage(1);
            }}
            className="uiverse-input"
          >
            <option value="ALL">All Sections</option>
            {SECTION_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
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
            <option value="ALL">All Session Types</option>
            {SESSION_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              setSortBy(sb);
              setSortOrder(so as 'asc' | 'desc');
              setPage(1);
            }}
            className="uiverse-input"
          >
            <option value="date:desc">Newest Date First</option>
            <option value="date:asc">Oldest Date First</option>
            <option value="serialNumber:desc">Serial # High-Low</option>
            <option value="serialNumber:asc">Serial # Low-High</option>
          </select>
        </div>
      </SpotlightCard>

      {/* Content */}
      {loading ? (
        <CardSkeleton count={6} />
      ) : sessions.length === 0 ? (
        <SpotlightCard className="py-14 text-center">
          <p className="text-sm text-slate-400">No class records match the current filters.</p>
        </SpotlightCard>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => {
            const hasGps = s.photos?.some(
              (p) => p.latitude !== null && p.longitude !== null
            );
            return (
              <SpotlightCard key={s._id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#176BC0]/20 px-2.5 py-1 text-xs font-bold text-sky-400">
                      #{s.serialNumber} • {formatUtcDateDisplay(s.date)}
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${getSessionTypeColor(
                        s.sessionType
                      )}`}
                    >
                      {s.sessionType}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {s.className} — {s.section} • {s.period}
                    {formatSessionTiming(s.startTime, s.endTime)
                      ? ` • ${formatSessionTiming(s.startTime, s.endTime)}`
                      : ''}
                  </p>
                  <h3 className="mt-1 text-base font-bold leading-snug">
                    {s.todaysTopic}
                  </h3>
                  {s.topicDescription && (
                    <p className="mt-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-300">
                      {s.topicDescription}
                    </p>
                  )}
                  {s.studentsProgress && (
                    <p className="mt-2 line-clamp-2 rounded-xl bg-slate-100 dark:bg-[#10192B]/80 p-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <strong>Progress:</strong> {s.studentsProgress}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-200 dark:border-[#233452] pt-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-semibold text-emerald-500">
                      {s.attendance.todayPresent}/{s.attendance.totalStrength} Present
                    </span>
                    {s.photos?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Camera className="h-3.5 w-3.5" />
                        {s.photos.length}
                      </span>
                    )}
                    {hasGps && (
                      <span
                        className="inline-flex items-center gap-0.5 text-cyan-400"
                        title="GPS coordinates recorded"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setViewingSession(s)}
                      className="rounded-lg p-1.5 text-sky-400 hover:bg-sky-500/15"
                      title="View full record"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setEditingSession(s)}
                      className="rounded-lg p-1.5 text-amber-400 hover:bg-amber-500/15"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(s)}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      ) : (
        <SpotlightCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-slate-100 dark:bg-[#10192B] uppercase text-slate-500 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">S.No</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Class &amp; Sec</th>
                  <th className="px-4 py-3">Period &amp; Timing</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Topic</th>
                  <th className="px-4 py-3">Attendance</th>
                  <th className="px-4 py-3">Photos</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#233452]">
                {sessions.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-[#10192B]/60">
                    <td className="px-4 py-3 font-bold text-sky-500">#{s.serialNumber}</td>
                    <td className="px-4 py-3">{formatUtcDateDisplay(s.date)}</td>
                    <td className="px-4 py-3 font-semibold">
                      {s.className} {s.section}
                    </td>
                    <td className="px-4 py-3">
                      <span>{s.period}</span>
                      {formatSessionTiming(s.startTime, s.endTime) && (
                        <span className="block text-[11px] text-slate-400">
                          {formatSessionTiming(s.startTime, s.endTime)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{s.sessionType}</td>
                    <td className="px-4 py-3 max-w-xs truncate">{s.todaysTopic}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-500">
                      {s.attendance.todayPresent} / {s.attendance.totalStrength}
                    </td>
                    <td className="px-4 py-3">{s.photos?.length || 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center gap-1.5">
                        <button
                          onClick={() => setViewingSession(s)}
                          className="rounded-lg p-1 text-sky-400 hover:bg-sky-500/15"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditingSession(s)}
                          className="rounded-lg p-1 text-amber-400 hover:bg-amber-500/15"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SpotlightCard>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-xl border border-slate-300 dark:border-[#233452] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-slate-400">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="rounded-xl border border-slate-300 dark:border-[#233452] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <SessionDetailModal
        session={viewingSession}
        onClose={() => setViewingSession(null)}
        onEdit={(s) => {
          setViewingSession(null);
          setEditingSession(s);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete Session #${deleteTarget?.serialNumber}?`}
        description="This permanently deletes this class session and any attached photos."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
