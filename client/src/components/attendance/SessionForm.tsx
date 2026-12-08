import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  PERIOD_OPTIONS,
  SECTION_OPTIONS,
  SESSION_TYPE_OPTIONS,
  type ClassOption,
  type ClassSession,
  type PhotoAttachment,
  type SectionOption,
  type SessionTypeOption,
} from '../../types';
import {
  aiService,
  sessionService,
  type PendingPhotoUpload,
} from '../../services/atlService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import {
  getIstTimeInfo,
  resolveImageUrl,
  toInputDateString,
} from '../../utils/formatters';

interface SessionFormProps {
  existingSession?: ClassSession | null;
  initialDate?: string;
  onSuccess: (saved: ClassSession) => void;
  onCancel?: () => void;
}

export function SessionForm({
  existingSession,
  initialDate,
  onSuccess,
  onCancel,
}: SessionFormProps) {
  const { showToast } = useToast();
  const isEdit = Boolean(existingSession);

  const [serialNumber, setSerialNumber] = useState<string>(
    existingSession ? String(existingSession.serialNumber) : ''
  );
  const [serialEdited, setSerialEdited] = useState<boolean>(Boolean(existingSession));

  const [date, setDate] = useState<string>(
    existingSession
      ? toInputDateString(existingSession.date)
      : initialDate || getIstTimeInfo().isoDateIst
  );
  const [period, setPeriod] = useState<string>(existingSession?.period || 'Period 1');
  const [customPeriod, setCustomPeriod] = useState<string>('');
  const [startTime, setStartTime] = useState<string>(
    existingSession?.startTime || '09:00'
  );
  const [endTime, setEndTime] = useState<string>(
    existingSession?.endTime || '09:45'
  );
  const [className, setClassName] = useState<ClassOption>(
    existingSession?.className || 'Class VI'
  );
  const [section, setSection] = useState<SectionOption>(
    existingSession?.section || 'Section A'
  );
  const [sessionType, setSessionType] = useState<SessionTypeOption>(
    existingSession?.sessionType || 'Regular'
  );

  // Six non-negative integer attendance fields
  const [totalStrength, setTotalStrength] = useState<string>(
    existingSession ? String(existingSession.attendance.totalStrength) : '40'
  );
  const [todayPresent, setTodayPresent] = useState<string>(
    existingSession ? String(existingSession.attendance.todayPresent) : '0'
  );
  const [leaveCount, setLeaveCount] = useState<string>(
    existingSession ? String(existingSession.attendance.leave) : '0'
  );
  const [notRespond, setNotRespond] = useState<string>(
    existingSession ? String(existingSession.attendance.notRespond) : '0'
  );
  const [onDuty, setOnDuty] = useState<string>(
    existingSession ? String(existingSession.attendance.onDuty) : '0'
  );
  const [staffWard, setStaffWard] = useState<string>(
    existingSession ? String(existingSession.attendance.staffWard) : '0'
  );

  const [todaysTopic, setTodaysTopic] = useState(existingSession?.todaysTopic || '');
  const [topicDescription, setTopicDescription] = useState(
    existingSession?.topicDescription || ''
  );
  const [studentsProgress, setStudentsProgress] = useState(
    existingSession?.studentsProgress || ''
  );

  // Existing photos (when editing) & newly selected photos
  const [retainedPhotos, setRetainedPhotos] = useState<PhotoAttachment[]>(
    existingSession?.photos || []
  );
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhotoUpload[]>([]);

  // GPS state
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'unavailable'>('idle');
  const [gpsCoords, setGpsCoords] = useState<{
    latitude: number | null;
    longitude: number | null;
    accuracy: number | null;
    capturedAt: string | null;
    source: 'gps' | 'manual' | 'unavailable';
    label: string;
  }>({
    latitude: null,
    longitude: null,
    accuracy: null,
    capturedAt: null,
    source: 'unavailable',
    label: '',
  });
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [manualLabel, setManualLabel] = useState('');
  const [showManualGps, setShowManualGps] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [aiBusyField, setAiBusyField] = useState<string | null>(null);

  useEffect(() => {
    if (!isEdit) {
      sessionService
        .getNextSerial()
        .then((num) => {
          if (!serialEdited) {
            setSerialNumber(String(num));
          }
        })
        .catch(() => {});
    } else if (existingSession) {
      const isStandard = (PERIOD_OPTIONS as readonly string[]).includes(existingSession.period);
      if (!isStandard) {
        setPeriod('Custom');
        setCustomPeriod(existingSession.period);
      }
    }
  }, [isEdit, existingSession, serialEdited]);

  // Parse non-negative integers strictly
  const parsedAttendance = useMemo(() => {
    const parseIntSafe = (v: string) => {
      if (!/^\d+$/.test(v.trim())) return NaN;
      return Number(v.trim());
    };
    const total = parseIntSafe(totalStrength);
    const present = parseIntSafe(todayPresent);
    const leave = parseIntSafe(leaveCount);
    const nr = parseIntSafe(notRespond);
    const od = parseIntSafe(onDuty);
    const sw = parseIntSafe(staffWard);

    const allValidInts =
      [total, present, leave, nr, od, sw].every((n) => Number.isInteger(n) && n >= 0);

    const sum = allValidInts ? present + leave + nr + od + sw : NaN;
    const isBalanced = allValidInts && total === sum;

    return { total, present, leave, nr, od, sw, allValidInts, sum, isBalanced };
  }, [totalStrength, todayPresent, leaveCount, notRespond, onDuty, staffWard]);

  const captureBrowserGps = (): Promise<typeof gpsCoords> => {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        setGpsStatus('unavailable');
        const fallback = {
          latitude: null,
          longitude: null,
          accuracy: null,
          capturedAt: null,
          source: 'unavailable' as const,
          label: '',
        };
        setGpsCoords(fallback);
        resolve(fallback);
        return;
      }

      setGpsStatus('locating');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const captured = {
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy),
            capturedAt: new Date(pos.timestamp).toISOString(),
            source: 'gps' as const,
            label: manualLabel.trim(),
          };
          setGpsCoords(captured);
          setGpsStatus('ready');
          resolve(captured);
        },
        () => {
          setGpsStatus('unavailable');
          const fallback = {
            latitude: null,
            longitude: null,
            accuracy: null,
            capturedAt: null,
            source: 'unavailable' as const,
            label: '',
          };
          setGpsCoords(fallback);
          resolve(fallback);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let currentLoc = gpsCoords;
    if (currentLoc.source === 'unavailable' && gpsStatus === 'idle') {
      currentLoc = await captureBrowserGps();
    }

    const newItems: PendingPhotoUpload[] = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      latitude: currentLoc.latitude,
      longitude: currentLoc.longitude,
      accuracy: currentLoc.accuracy,
      capturedAt: currentLoc.capturedAt,
      locationSource: currentLoc.source,
      locationLabel: currentLoc.label,
    }));

    setPendingPhotos((prev) => [...prev, ...newItems]);
    e.target.value = '';
  };

  const applyManualLocation = () => {
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      showToast('Enter valid latitude (-90 to 90) and longitude (-180 to 180).', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const nextLoc = {
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      accuracy: null,
      capturedAt: nowIso,
      source: 'manual' as const,
      label: manualLabel.trim() || 'Manual ATL Lab Location',
    };
    setGpsCoords(nextLoc);
    setGpsStatus('ready');
    setPendingPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        latitude: nextLoc.latitude,
        longitude: nextLoc.longitude,
        accuracy: null,
        capturedAt: nowIso,
        locationSource: 'manual',
        locationLabel: nextLoc.label,
      }))
    );
    showToast('Manual GPS coordinates applied to attached photos', 'success');
  };

  const removePendingPhoto = (index: number) => {
    setPendingPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const removeRetainedPhoto = (photoId?: string) => {
    if (!photoId) return;
    setRetainedPhotos((prev) => prev.filter((p) => p._id !== photoId));
  };

  const handleAiAssist = async (
    target: 'topic_description' | 'students_progress' | 'activity_summary'
  ) => {
    const seedText =
      target === 'topic_description'
        ? topicDescription.trim() || todaysTopic.trim()
        : target === 'students_progress'
        ? studentsProgress.trim() || `${todaysTopic.trim()}. Present: ${todayPresent}/${totalStrength}.`
        : `${todaysTopic.trim()}. ${topicDescription.trim()}`.trim();

    if (!seedText || seedText.length < 2) {
      showToast("Enter Today's Topic or a short draft first so AI can assist.", 'info');
      return;
    }

    setAiBusyField(target);
    try {
      const generated = await aiService.generate({
        type: target,
        prompt: seedText,
        className,
        section,
        todaysTopic,
      });
      if (target === 'topic_description' || target === 'activity_summary') {
        setTopicDescription(generated);
      } else {
        setStudentsProgress(generated);
      }
      showToast('AI draft generated! Review and edit freely before saving.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'AI generation failed'), 'error');
    } finally {
      setAiBusyField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedSerial = serialNumber.trim();
    let parsedSerial: number | undefined;
    if (trimmedSerial !== '') {
      if (!/^\d+$/.test(trimmedSerial) || Number(trimmedSerial) < 1) {
        showToast('Serial number must be a positive whole number (1 or greater).', 'error');
        return;
      }
      parsedSerial = Number(trimmedSerial);
    }
    const resolvedPeriod = period === 'Custom' ? customPeriod.trim() : period;
    if (!resolvedPeriod) {
      showToast('Please select or enter a valid period.', 'error');
      return;
    }
    if (!startTime || !endTime) {
      showToast('Please enter both class starting timing and ending timing.', 'error');
      return;
    }
    if (endTime <= startTime) {
      showToast('Ending timing must be later than starting timing.', 'error');
      return;
    }
    if (!parsedAttendance.allValidInts) {
      showToast('All six attendance fields must be non-negative whole numbers.', 'error');
      return;
    }
    if (!parsedAttendance.isBalanced) {
      showToast(
        `Attendance mismatch: Total Strength (${parsedAttendance.total}) must equal sum (${parsedAttendance.sum}).`,
        'error'
      );
      return;
    }
    if (todaysTopic.trim().length < 2) {
      showToast("Please enter Today's Topic.", 'error');
      return;
    }

    const payload = {
      ...(parsedSerial !== undefined ? { serialNumber: parsedSerial } : {}),
      date,
      period: resolvedPeriod,
      startTime,
      endTime,
      className,
      section,
      sessionType,
      attendance: {
        totalStrength: parsedAttendance.total,
        todayPresent: parsedAttendance.present,
        leave: parsedAttendance.leave,
        notRespond: parsedAttendance.nr,
        onDuty: parsedAttendance.od,
        staffWard: parsedAttendance.sw,
      },
      todaysTopic: todaysTopic.trim(),
      topicDescription: topicDescription.trim(),
      studentsProgress: studentsProgress.trim(),
    };

    setSubmitting(true);
    setUploadProgress(0);

    try {
      if (isEdit && existingSession) {
        const retainedIds = retainedPhotos
          .map((p) => p._id)
          .filter((id): id is string => Boolean(id));
        const res = await sessionService.update(
          existingSession._id,
          payload,
          retainedIds,
          pendingPhotos,
          setUploadProgress
        );
        showToast(res.message, 'success');
        onSuccess(res.session);
      } else {
        const res = await sessionService.create(payload, pendingPhotos, setUploadProgress);
        showToast(res.message, 'success');
        onSuccess(res.session);
      }
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save class session'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const attendanceFields = [
    { label: 'Total Strength', value: totalStrength, setter: setTotalStrength, accent: 'border-sky-500/40' },
    { label: 'Today Present', value: todayPresent, setter: setTodayPresent, accent: 'border-emerald-500/40' },
    { label: 'Leave', value: leaveCount, setter: setLeaveCount, accent: 'border-amber-500/40' },
    { label: 'Not Respond', value: notRespond, setter: setNotRespond, accent: 'border-rose-500/40' },
    { label: 'On Duty', value: onDuty, setter: setOnDuty, accent: 'border-cyan-500/40' },
    { label: 'Staff Ward', value: staffWard, setter: setStaffWard, accent: 'border-violet-500/40' },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Basic Information */}
      <div className="uiverse-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#233452] pb-4">
          <div>
            <h3 className="text-base font-semibold">Basic Session Information</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each class record counts as exactly 1 ATL session.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#176BC0]/40 bg-[#176BC0]/15 px-3 py-1.5">
            <label
              htmlFor="session-serial-number"
              className="text-xs font-semibold text-sky-600 dark:text-sky-300 whitespace-nowrap"
            >
              Serial No: #
            </label>
            <input
              id="session-serial-number"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder="Auto"
              value={serialNumber}
              onChange={(e) => {
                setSerialEdited(true);
                setSerialNumber(e.target.value);
              }}
              className="w-20 rounded-lg border border-[#176BC0]/40 bg-white dark:bg-[#0B1020] px-2.5 py-1 text-sm font-bold text-slate-900 dark:text-white focus:border-[#176BC0] focus:outline-none"
              title="Auto-suggested serial number (customizable)"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="uiverse-input"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
              Period
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="uiverse-input"
            >
              {PERIOD_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value="Custom">Custom Period...</option>
            </select>
            {period === 'Custom' && (
              <input
                type="text"
                placeholder="e.g., Extra Lab / Zero Period"
                value={customPeriod}
                onChange={(e) => setCustomPeriod(e.target.value)}
                className="uiverse-input mt-2"
                required
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
                Starting Timing
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="uiverse-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
                Ending Timing
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="uiverse-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
              Class
            </label>
            <select
              value={className}
              onChange={(e) => setClassName(e.target.value as ClassOption)}
              className="uiverse-input"
            >
              {CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value as SectionOption)}
              className="uiverse-input"
            >
              {SECTION_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Attendance Details & Live Validation */}
      <div className="uiverse-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#233452] pb-4">
          <div>
            <h3 className="text-base font-semibold">Attendance Details</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total Strength must equal Present + Leave + Not Respond + On Duty + Staff Ward.
            </p>
          </div>

          {/* Live Verification Badge */}
          {parsedAttendance.isBalanced ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-500 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                Verified: {parsedAttendance.sum} / {parsedAttendance.total} Students Matched
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-500 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
              <span>
                {parsedAttendance.allValidInts
                  ? `Mismatch: Category sum is ${parsedAttendance.sum}, Total Strength is ${parsedAttendance.total}`
                  : 'Enter non-negative whole numbers in all six fields'}
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {attendanceFields.map((field) => (
            <div
              key={field.label}
              className={`rounded-2xl border ${field.accent} bg-slate-50 dark:bg-[#10192B]/70 p-3.5`}
            >
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {field.label}
              </label>
              <input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                required
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 dark:border-[#233452] bg-white dark:bg-[#0B1020] px-3 py-2 text-lg font-bold text-slate-900 dark:text-white focus:border-[#176BC0] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 3. Class Session Type */}
      <div className="uiverse-card p-5 sm:p-6">
        <h3 className="text-base font-semibold">Class Session Type</h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Select one session classification for this record.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SESSION_TYPE_OPTIONS.map((typeOpt) => {
            const active = sessionType === typeOpt;
            return (
              <button
                key={typeOpt}
                type="button"
                onClick={() => setSessionType(typeOpt)}
                className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all ${
                  active
                    ? 'border-[#176BC0] bg-[#176BC0]/20 text-sky-700 dark:text-white shadow-[0_0_16px_rgba(23,107,192,0.3)]'
                    : 'border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/70 text-slate-600 dark:text-slate-300 hover:border-[#176BC0]/50'
                }`}
              >
                <span className="text-sm font-semibold">{typeOpt}</span>
                <span
                  className={`h-3.5 w-3.5 rounded-full border-2 ${
                    active
                      ? 'border-white bg-[#176BC0]'
                      : 'border-slate-400 dark:border-slate-500'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Teaching Details with Gemini AI Assist */}
      <div className="uiverse-card p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold">Teaching Details &amp; Observations</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Use the Gemini AI buttons to expand short notes into polished teaching documentation.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-300">
            Today&apos;s Topic *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Arduino LED Blinking & Digital Output Pins"
            value={todaysTopic}
            onChange={(e) => setTodaysTopic(e.target.value)}
            className="uiverse-input"
          />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
              Topic Description
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAiAssist('topic_description')}
                disabled={aiBusyField !== null}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-600 dark:text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
              >
                {aiBusyField === 'topic_description' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>AI Topic Description</span>
              </button>
              <button
                type="button"
                onClick={() => handleAiAssist('activity_summary')}
                disabled={aiBusyField !== null}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
              >
                {aiBusyField === 'activity_summary' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>AI Activity Summary</span>
              </button>
            </div>
          </div>
          <textarea
            rows={4}
            placeholder="Describe the concepts taught, circuits/components demonstrated, and student activities..."
            value={topicDescription}
            onChange={(e) => setTopicDescription(e.target.value)}
            className="uiverse-input resize-y"
          />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
              Students&apos; Progress
            </label>
            <button
              type="button"
              onClick={() => handleAiAssist('students_progress')}
              disabled={aiBusyField !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {aiBusyField === 'students_progress' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>AI Improve Progress</span>
            </button>
          </div>
          <textarea
            rows={4}
            placeholder="Record observations on student understanding, participation, practical work, activity completion, and learning outcomes..."
            value={studentsProgress}
            onChange={(e) => setStudentsProgress(e.target.value)}
            className="uiverse-input resize-y"
          />
        </div>
      </div>

      {/* 5. Geo-Tagged Classroom Photo Upload */}
      <div className="uiverse-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Geo-Tagged Classroom Photos</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Attach multiple photos. Browser GPS coordinates are recorded separately in MongoDB when permitted.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => captureBrowserGps()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:bg-sky-500/20"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>
                {gpsStatus === 'locating'
                  ? 'Fetching GPS...'
                  : gpsCoords.source === 'gps'
                  ? 'Refresh GPS'
                  : 'Capture GPS Location'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowManualGps((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-[#233452] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#10192B]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Manual Coordinates</span>
            </button>
          </div>
        </div>

        {/* GPS Status Indicator */}
        {gpsCoords.latitude !== null && gpsCoords.longitude !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <MapPin className="h-4 w-4 shrink-0" />
              <span>
                Location captured ({gpsCoords.source.toUpperCase()}):{' '}
                <strong>
                  {gpsCoords.latitude}, {gpsCoords.longitude}
                </strong>
                {gpsCoords.accuracy ? ` (±${gpsCoords.accuracy}m)` : ''}
                {gpsCoords.label ? ` • ${gpsCoords.label}` : ''}
              </span>
            </div>
            <a
              href={`https://www.openstreetmap.org/?mlat=${gpsCoords.latitude}&mlon=${gpsCoords.longitude}#map=16/${gpsCoords.latitude}/${gpsCoords.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-sky-500 hover:underline"
            >
              Preview on Map →
            </a>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/60 px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
            {gpsStatus === 'unavailable'
              ? 'GPS permission unavailable or denied. Photos will save without fabricated GPS coordinates unless you enter manual coordinates.'
              : 'GPS will be requested automatically when you attach classroom photos.'}
          </div>
        )}

        {showManualGps && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/70 p-4 sm:grid-cols-4">
            <input
              type="number"
              step="any"
              placeholder="Latitude (e.g. 22.5726)"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              className="uiverse-input"
            />
            <input
              type="number"
              step="any"
              placeholder="Longitude (e.g. 88.3639)"
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              className="uiverse-input"
            />
            <input
              type="text"
              placeholder="Location label (optional)"
              value={manualLabel}
              onChange={(e) => setManualLabel(e.target.value)}
              className="uiverse-input"
            />
            <button
              type="button"
              onClick={applyManualLocation}
              className="rounded-xl bg-[#176BC0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D7CE0]"
            >
              Apply Coordinates
            </button>
          </div>
        )}

        {/* File Dropzone */}
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-[#2A3E63] bg-slate-50/70 dark:bg-[#10192B]/50 px-6 py-7 text-center transition hover:border-[#176BC0]">
          <UploadCloud className="h-8 w-8 text-sky-500" />
          <p className="mt-2 text-sm font-semibold">
            Click to select classroom photographs
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Supports multiple JPG, PNG, or WEBP images (max 8MB each)
          </p>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handlePhotoSelect}
            className="hidden"
          />
        </label>

        {/* Previews */}
        {(retainedPhotos.length > 0 || pendingPhotos.length > 0) && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {retainedPhotos.map((photo) => (
              <div
                key={photo._id || photo.publicId}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#233452] bg-[#10192B]"
              >
                <img
                  src={resolveImageUrl(photo.imageUrl)}
                  alt="Saved classroom"
                  className="h-32 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeRetainedPhoto(photo._id)}
                  className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-rose-400 hover:bg-rose-600 hover:text-white transition"
                  aria-label="Remove saved photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <div className="px-2.5 py-1.5 text-[10px] text-slate-300 truncate">
                  {photo.latitude !== null && photo.longitude !== null
                    ? `GPS: ${photo.latitude}, ${photo.longitude}`
                    : 'Saved photo • No GPS'}
                </div>
              </div>
            ))}

            {pendingPhotos.map((photo, idx) => (
              <div
                key={photo.previewUrl}
                className="group relative overflow-hidden rounded-2xl border border-[#176BC0]/50 bg-[#10192B]"
              >
                <img
                  src={photo.previewUrl}
                  alt={`Preview ${idx + 1}`}
                  className="h-32 w-full object-cover"
                />
                <span className="absolute left-2 top-2 rounded-md bg-[#176BC0] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  New
                </span>
                <button
                  type="button"
                  onClick={() => removePendingPhoto(idx)}
                  className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-rose-400 hover:bg-rose-600 hover:text-white transition"
                  aria-label="Remove new photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <div className="px-2.5 py-1.5 text-[10px] text-slate-300 truncate">
                  {photo.latitude !== null && photo.longitude !== null
                    ? `${photo.locationSource.toUpperCase()}: ${photo.latitude}, ${photo.longitude}`
                    : 'No GPS captured'}
                </div>
              </div>
            ))}
          </div>
        )}

        {submitting && pendingPhotos.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Uploading photos &amp; saving session...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-[#176BC0] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Submit Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-xl border border-slate-300 dark:border-[#233452] px-5 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#17243A]"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || !parsedAttendance.isBalanced}
          className="uiverse-glow-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Session...</span>
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              <span>{isEdit ? 'Update Class Session' : 'Save Class Session'}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
