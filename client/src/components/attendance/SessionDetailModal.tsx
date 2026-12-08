import { X, Calendar, Clock, MapPin, Users, BookOpen, Pencil } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ClassSession } from '../../types';
import {
  formatSessionTiming,
  formatUtcDateDisplay,
  getSessionTypeColor,
  resolveImageUrl,
} from '../../utils/formatters';

interface SessionDetailModalProps {
  session: ClassSession | null;
  onClose: () => void;
  onEdit?: (session: ClassSession) => void;
}

export function SessionDetailModal({
  session,
  onClose,
  onEdit,
}: SessionDetailModalProps) {
  return (
    <AnimatePresence>
      {session && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/70 bg-white dark:bg-[#17243A] p-6 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-[#233452] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#176BC0] px-2.5 py-0.5 text-xs font-bold text-white">
                    Serial #{session.serialNumber}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${getSessionTypeColor(
                      session.sessionType
                    )}`}
                  >
                    {session.sessionType}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold">{session.todaysTopic}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatUtcDateDisplay(session.date)}
                  </span>
                  <span>•</span>
                  <span>{session.period}</span>
                  {formatSessionTiming(session.startTime, session.endTime) && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatSessionTiming(session.startTime, session.endTime)}
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span className="font-semibold text-sky-500">
                    {session.className} — {session.section}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onEdit && (
                  <button
                    onClick={() => onEdit(session)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#176BC0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D7CE0]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Attendance Breakdown */}
            <div className="mt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Users className="h-4 w-4 text-sky-400" />
                <span>Attendance Summary</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
                {[
                  { label: 'Total', val: session.attendance.totalStrength },
                  { label: 'Present', val: session.attendance.todayPresent },
                  { label: 'Leave', val: session.attendance.leave },
                  { label: 'Not Resp.', val: session.attendance.notRespond },
                  { label: 'On Duty', val: session.attendance.onDuty },
                  { label: 'Staff Ward', val: session.attendance.staffWard },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] p-3 text-center"
                  >
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</p>
                    <p className="mt-1 text-lg font-bold">{item.val}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Teaching Notes */}
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-500">
                  <BookOpen className="h-4 w-4" />
                  <span>Topic Description</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {session.topicDescription || 'No description recorded.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-500">
                  <Users className="h-4 w-4" />
                  <span>Students&apos; Progress</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {session.studentsProgress || 'No student progress observations recorded.'}
                </p>
              </div>
            </div>

            {/* Photos & GPS */}
            {session.photos && session.photos.length > 0 && (
              <div className="mt-5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Classroom Photographs ({session.photos.length})
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {session.photos.map((photo, idx) => (
                    <div
                      key={photo._id || idx}
                      className="overflow-hidden rounded-2xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]"
                    >
                      <img
                        src={resolveImageUrl(photo.imageUrl)}
                        alt={`Session #${session.serialNumber} photo ${idx + 1}`}
                        className="h-48 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          {photo.latitude !== null && photo.longitude !== null
                            ? `${photo.latitude}, ${photo.longitude}`
                            : 'No GPS coordinates'}
                        </span>
                        {photo.latitude !== null && photo.longitude !== null && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${photo.latitude}&mlon=${photo.longitude}#map=16/${photo.latitude}/${photo.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 font-semibold text-sky-500 hover:underline"
                          >
                            Map ↗
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
