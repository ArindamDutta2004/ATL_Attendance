import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Session, IPhotoAttachment } from '../models/Session.js';
import { Counter, getNextSerialNumber, syncCounterAtLeast } from '../models/Counter.js';
import { uploadImageBuffer, deleteStoredImage } from '../config/cloudinary.js';
import {
  photoMetadataSchema,
  sessionPayloadSchema,
} from '../validators/sessionValidator.js';
import {
  buildSessionFilter,
  normalizeDateToUtcDay,
} from '../utils/sessionQuery.js';

function parseBodyPayload(req: AuthRequest) {
  if (typeof req.body?.payload === 'string') {
    return JSON.parse(req.body.payload);
  }
  return req.body;
}

function parsePhotoMetadata(req: AuthRequest): Array<ReturnType<typeof photoMetadataSchema.parse>> {
  if (!req.body?.photoMetadata) return [];
  const raw =
    typeof req.body.photoMetadata === 'string'
      ? JSON.parse(req.body.photoMetadata)
      : req.body.photoMetadata;
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => photoMetadataSchema.parse(item));
}

export async function getNextSerialPreview(
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const counter = await Counter.findById('session_serial').lean();
    const maxDoc = await Session.findOne().sort({ serialNumber: -1 }).select('serialNumber').lean();
    const currentMax = Math.max(counter?.seq || 0, maxDoc?.serialNumber || 0);
    res.json({ success: true, nextSerialNumber: currentMax + 1 });
  } catch (err) {
    next(err);
  }
}

export async function createSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const uploadedPublicIds: string[] = [];
  try {
    const rawPayload = parseBodyPayload(req);
    const validated = sessionPayloadSchema.parse(rawPayload);
    const metadataList = parsePhotoMetadata(req);

    const files = (req.files as Express.Multer.File[]) || [];
    const photos: IPhotoAttachment[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const meta = metadataList[i] || {
        latitude: null,
        longitude: null,
        accuracy: null,
        capturedAt: null,
        locationSource: 'unavailable' as const,
        locationLabel: '',
      };

      const uploaded = await uploadImageBuffer(
        file.buffer,
        file.originalname,
        file.mimetype
      );
      uploadedPublicIds.push(uploaded.publicId);

      const hasCoords =
        typeof meta.latitude === 'number' &&
        typeof meta.longitude === 'number' &&
        Number.isFinite(meta.latitude) &&
        Number.isFinite(meta.longitude);

      photos.push({
        imageUrl: uploaded.imageUrl,
        publicId: uploaded.publicId,
        latitude: hasCoords ? meta.latitude! : null,
        longitude: hasCoords ? meta.longitude! : null,
        accuracy: typeof meta.accuracy === 'number' ? meta.accuracy : null,
        capturedAt: meta.capturedAt ? new Date(meta.capturedAt) : null,
        locationSource: hasCoords ? meta.locationSource || 'gps' : 'unavailable',
        locationLabel: meta.locationLabel || '',
      });
    }

    let serialNumber: number;
    if (validated.serialNumber !== undefined) {
      const duplicate = await Session.exists({ serialNumber: validated.serialNumber });
      if (duplicate) {
        throw new AppError(
          `Serial number #${validated.serialNumber} already exists. Please choose a unique serial number.`,
          409
        );
      }
      serialNumber = validated.serialNumber;
      await syncCounterAtLeast(serialNumber);
    } else {
      serialNumber = await getNextSerialNumber(Session);
    }

    const session = await Session.create({
      serialNumber,
      date: normalizeDateToUtcDay(validated.date),
      period: validated.period,
      startTime: validated.startTime,
      endTime: validated.endTime,
      className: validated.className,
      section: validated.section,
      sessionType: validated.sessionType,
      attendance: validated.attendance,
      todaysTopic: validated.todaysTopic,
      topicDescription: validated.topicDescription,
      studentsProgress: validated.studentsProgress,
      photos,
    });

    res.status(201).json({
      success: true,
      message: `Session #${serialNumber} saved successfully`,
      session,
    });
  } catch (err) {
    // Cleanup uploaded files if DB save failed
    for (const pid of uploadedPublicIds) {
      await deleteStoredImage(pid);
    }
    next(err);
  }
}

export async function getSessions(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      startDate,
      endDate,
      month,
      className,
      section,
      sessionType,
      search,
      sortBy = 'date',
      sortOrder = 'desc',
      page = '1',
      limit = '20',
    } = req.query as Record<string, string>;

    const filter = buildSessionFilter({
      startDate,
      endDate,
      month,
      className,
      section,
      sessionType,
      search,
    });

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const dir = sortOrder === 'asc' ? 1 : -1;

    const allowedSort: Record<string, Record<string, 1 | -1>> = {
      date: { date: dir, serialNumber: dir },
      serialNumber: { serialNumber: dir },
      className: { className: dir, date: -1 },
      attendance: { 'attendance.todayPresent': dir, date: -1 },
    };
    const sortObj = allowedSort[sortBy] || { date: -1, serialNumber: -1 };

    const [sessions, total] = await Promise.all([
      Session.find(filter)
        .sort(sortObj)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Session.countDocuments(filter),
    ]);

    res.json({
      success: true,
      sessions,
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

export async function getSessionById(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await Session.findById(req.params.id).lean();
    if (!session) {
      throw new AppError('Class session not found', 404);
    }
    res.json({ success: true, session });
  } catch (err) {
    next(err);
  }
}

export async function updateSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const newlyUploadedIds: string[] = [];
  try {
    const existing = await Session.findById(req.params.id);
    if (!existing) {
      throw new AppError('Class session not found', 404);
    }

    const rawPayload = parseBodyPayload(req);
    const validated = sessionPayloadSchema.parse(rawPayload);
    const metadataList = parsePhotoMetadata(req);

    // Determine which existing photos are retained (avoid duplicating photo records)
    let retainedIds: string[] | null = null;
    if (rawPayload.retainedPhotoIds && Array.isArray(rawPayload.retainedPhotoIds)) {
      retainedIds = rawPayload.retainedPhotoIds.map(String);
    } else if (typeof req.body?.retainedPhotoIds === 'string') {
      retainedIds = JSON.parse(req.body.retainedPhotoIds).map(String);
    }

    const toPlainPhoto = (p: IPhotoAttachment): IPhotoAttachment => ({
      _id: p._id,
      imageUrl: p.imageUrl,
      publicId: p.publicId,
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
      accuracy: p.accuracy ?? null,
      capturedAt: p.capturedAt ?? null,
      locationSource: p.locationSource || 'unavailable',
      locationLabel: p.locationLabel || '',
    });

    let finalPhotos: IPhotoAttachment[] = existing.photos.map(toPlainPhoto);
    const removedPhotos: IPhotoAttachment[] = [];

    if (retainedIds !== null) {
      const keepSet = new Set(retainedIds);
      finalPhotos = [];
      for (const p of existing.photos) {
        if (p._id && keepSet.has(p._id.toString())) {
          finalPhotos.push(toPlainPhoto(p));
        } else {
          removedPhotos.push(toPlainPhoto(p));
        }
      }
    }

    const files = (req.files as Express.Multer.File[]) || [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const meta = metadataList[i] || {
        latitude: null,
        longitude: null,
        accuracy: null,
        capturedAt: null,
        locationSource: 'unavailable' as const,
        locationLabel: '',
      };

      const uploaded = await uploadImageBuffer(
        file.buffer,
        file.originalname,
        file.mimetype
      );
      newlyUploadedIds.push(uploaded.publicId);

      const hasCoords =
        typeof meta.latitude === 'number' &&
        typeof meta.longitude === 'number' &&
        Number.isFinite(meta.latitude) &&
        Number.isFinite(meta.longitude);

      finalPhotos.push({
        imageUrl: uploaded.imageUrl,
        publicId: uploaded.publicId,
        latitude: hasCoords ? meta.latitude! : null,
        longitude: hasCoords ? meta.longitude! : null,
        accuracy: typeof meta.accuracy === 'number' ? meta.accuracy : null,
        capturedAt: meta.capturedAt ? new Date(meta.capturedAt) : null,
        locationSource: hasCoords ? meta.locationSource || 'gps' : 'unavailable',
        locationLabel: meta.locationLabel || '',
      });
    }

    if (
      validated.serialNumber !== undefined &&
      validated.serialNumber !== existing.serialNumber
    ) {
      const duplicate = await Session.exists({
        serialNumber: validated.serialNumber,
        _id: { $ne: existing._id },
      });
      if (duplicate) {
        throw new AppError(
          `Serial number #${validated.serialNumber} already exists. Please choose a unique serial number.`,
          409
        );
      }
      existing.serialNumber = validated.serialNumber;
      await syncCounterAtLeast(validated.serialNumber);
    }

    existing.date = normalizeDateToUtcDay(validated.date);
    existing.period = validated.period;
    existing.startTime = validated.startTime;
    existing.endTime = validated.endTime;
    existing.className = validated.className;
    existing.section = validated.section;
    existing.sessionType = validated.sessionType;
    existing.attendance = validated.attendance;
    existing.todaysTopic = validated.todaysTopic;
    existing.topicDescription = validated.topicDescription;
    existing.studentsProgress = validated.studentsProgress;
    existing.photos = finalPhotos;

    await existing.save();

    // Safely delete removed photos from storage after successful DB update
    for (const removed of removedPhotos) {
      await deleteStoredImage(removed.publicId);
    }

    res.json({
      success: true,
      message: `Session #${existing.serialNumber} updated successfully`,
      session: existing,
    });
  } catch (err) {
    for (const pid of newlyUploadedIds) {
      await deleteStoredImage(pid);
    }
    next(err);
  }
}

export async function deleteSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      throw new AppError('Class session not found', 404);
    }

    const photosToDelete = [...session.photos];
    await Session.deleteOne({ _id: session._id });

    for (const photo of photosToDelete) {
      await deleteStoredImage(photo.publicId);
    }

    res.json({
      success: true,
      message: `Session #${session.serialNumber} deleted successfully`,
    });
  } catch (err) {
    next(err);
  }
}
