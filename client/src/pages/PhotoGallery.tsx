import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  ExternalLink,
  Images,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  SECTION_OPTIONS,
  SESSION_TYPE_OPTIONS,
  type GalleryPhotoItem,
} from '../types';
import { galleryService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import {
  formatUtcDateDisplay,
  getSessionTypeColor,
  resolveImageUrl,
} from '../utils/formatters';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { CardSkeleton } from '../components/ui/LoadingSkeleton';

export function PhotoGallery() {
  const { showToast } = useToast();

  const [photos, setPhotos] = useState<GalleryPhotoItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [className, setClassName] = useState('ALL');
  const [section, setSection] = useState('ALL');
  const [sessionType, setSessionType] = useState('ALL');

  const [selectedPhoto, setSelectedPhoto] = useState<GalleryPhotoItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryPhotoItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await galleryService.list({
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        className,
        section,
        sessionType,
      });
      setPhotos(res.photos || []);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load photo gallery'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, className, section, sessionType, showToast]);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  const handleDeletePhoto = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await galleryService.removePhoto(deleteTarget.photoId);
      showToast('Photo deleted from gallery and session', 'success');
      if (selectedPhoto?.photoId === deleteTarget.photoId) {
        setSelectedPhoto(null);
      }
      setDeleteTarget(null);
      fetchPhotos();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to delete photo'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Classroom Photo Gallery</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Geo-tagged classroom photos linked to their original ATL teaching sessions.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#176BC0]/40 bg-[#176BC0]/15 px-3.5 py-2 text-xs font-semibold text-sky-400">
          <Images className="h-4 w-4" />
          <span>{photos.length} Photo(s)</span>
        </div>
      </div>

      {/* Filters */}
      <SpotlightCard className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search topic or serial number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="uiverse-input pl-9"
            />
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="From Date"
            className="uiverse-input"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="To Date"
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

          <div className="grid grid-cols-2 gap-2">
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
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
              onChange={(e) => setSessionType(e.target.value)}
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

      {/* Grid */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : photos.length === 0 ? (
        <SpotlightCard className="flex flex-col items-center justify-center py-16 text-center">
          <Images className="h-10 w-10 text-slate-500" />
          <p className="mt-3 text-sm font-medium text-slate-400">
            No classroom photographs found.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Attach photos while saving an ATL class session to view them here.
          </p>
        </SpotlightCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {photos.map((item) => {
            const hasGps = item.latitude !== null && item.longitude !== null;
            return (
              <SpotlightCard
                key={item.photoId}
                className="group overflow-hidden p-0 cursor-pointer"
                onClick={() => setSelectedPhoto(item)}
              >
                <div className="relative h-48 overflow-hidden bg-[#10192B]">
                  <img
                    src={resolveImageUrl(item.imageUrl)}
                    alt={item.todaysTopic}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 rounded-lg bg-[#0B1020]/85 px-2.5 py-1 text-[11px] font-bold text-sky-400 backdrop-blur-sm">
                    Session #{item.serialNumber}
                  </span>
                  <span
                    className={`absolute right-3 top-3 rounded-lg border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${getSessionTypeColor(
                      item.sessionType
                    )}`}
                  >
                    {item.sessionType}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-sky-500">
                      {item.className} • {item.section}
                    </span>
                    <span>{formatUtcDateDisplay(`${item.date}T00:00:00Z`)}</span>
                  </div>
                  <h3 className="truncate text-sm font-semibold">{item.todaysTopic}</h3>

                  <div className="pt-1 border-t border-slate-200 dark:border-[#233452] flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin
                        className={`h-3.5 w-3.5 shrink-0 ${
                          hasGps ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      {hasGps
                        ? `${item.latitude}, ${item.longitude}`
                        : 'Location unavailable'}
                    </span>
                    {item.capturedAt && (
                      <span className="shrink-0">
                        {new Date(item.capturedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}

      {/* Full-Screen Lightbox with Location Panel & Map Preview */}
      <AnimatePresence>
        {selectedPhoto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/85 backdrop-blur-md"
              onClick={() => setSelectedPhoto(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 grid max-h-[92vh] w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-700/70 bg-[#10192B] text-slate-100 shadow-2xl lg:grid-cols-12"
            >
              {/* Image Canvas */}
              <div className="flex items-center justify-center bg-black/70 p-4 lg:col-span-8">
                <img
                  src={resolveImageUrl(selectedPhoto.imageUrl)}
                  alt={selectedPhoto.todaysTopic}
                  className="max-h-[75vh] w-auto rounded-xl object-contain"
                />
              </div>

              {/* Details & Map Panel */}
              <div className="flex flex-col justify-between overflow-y-auto p-5 lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#233452]">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-lg bg-[#176BC0] px-2.5 py-0.5 text-xs font-bold text-white">
                        Session #{selectedPhoto.serialNumber}
                      </span>
                      <h3 className="mt-2 text-lg font-bold leading-snug">
                        {selectedPhoto.todaysTopic}
                      </h3>
                    </div>
                    <button
                      onClick={() => setSelectedPhoto(null)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="space-y-2 rounded-xl border border-[#233452] bg-[#17243A]/70 p-3.5 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Calendar className="h-4 w-4 text-sky-400" />
                      <span>
                        {formatUtcDateDisplay(`${selectedPhoto.date}T00:00:00Z`)} •{' '}
                        {selectedPhoto.period}
                      </span>
                    </div>
                    <p className="font-semibold text-sky-300">
                      {selectedPhoto.className} — {selectedPhoto.section} ({selectedPhoto.sessionType})
                    </p>
                    {selectedPhoto.capturedAt && (
                      <div className="flex items-center gap-2 text-slate-400">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          Captured:{' '}
                          {new Date(selectedPhoto.capturedAt).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                          })}{' '}
                          IST
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Location Details & Map Preview */}
                  <div className="space-y-3 rounded-xl border border-[#233452] bg-[#17243A]/70 p-3.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-emerald-400">
                      <MapPin className="h-4 w-4" />
                      <span>Location Details</span>
                    </div>

                    {selectedPhoto.latitude !== null && selectedPhoto.longitude !== null ? (
                      <>
                        <div className="space-y-1 text-slate-300">
                          <p>
                            Latitude: <strong>{selectedPhoto.latitude}</strong>
                          </p>
                          <p>
                            Longitude: <strong>{selectedPhoto.longitude}</strong>
                          </p>
                          {selectedPhoto.accuracy !== null && (
                            <p>Accuracy: ±{selectedPhoto.accuracy}m</p>
                          )}
                          <p className="capitalize text-slate-400">
                            Source: {selectedPhoto.locationSource}
                            {selectedPhoto.locationLabel
                              ? ` (${selectedPhoto.locationLabel})`
                              : ''}
                          </p>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-[#233452]">
                          <iframe
                            title="Photo GPS Map Preview"
                            width="100%"
                            height="170"
                            src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                              selectedPhoto.longitude - 0.005
                            }%2C${selectedPhoto.latitude - 0.005}%2C${
                              selectedPhoto.longitude + 0.005
                            }%2C${selectedPhoto.latitude + 0.005}&layer=mapnik&marker=${
                              selectedPhoto.latitude
                            }%2C${selectedPhoto.longitude}`}
                          />
                        </div>

                        <a
                          href={`https://www.openstreetmap.org/?mlat=${selectedPhoto.latitude}&mlon=${selectedPhoto.longitude}#map=16/${selectedPhoto.latitude}/${selectedPhoto.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-sky-400 hover:underline"
                        >
                          <span>Open Full Map</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    ) : (
                      <p className="text-slate-400">
                        GPS coordinates were not recorded for this photograph.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#233452] flex justify-end">
                  <button
                    onClick={() => setDeleteTarget(selectedPhoto)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-600 hover:text-white transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Photo</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Classroom Photograph?"
        description="This removes the photo from the gallery and from its associated class session."
        loading={deleting}
        onConfirm={handleDeletePhoto}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
