import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Session } from '../models/Session.js';
import { deleteStoredImage } from '../config/cloudinary.js';
import { buildSessionFilter, formatUtcDate } from '../utils/sessionQuery.js';

export async function getGalleryPhotos(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as Record<string, string>;
    const filter = buildSessionFilter(query);
    filter['photos.0'] = { $exists: true };

    const sessions = await Session.find(filter)
      .sort({ date: -1, serialNumber: -1 })
      .select('serialNumber date period className section sessionType todaysTopic photos')
      .lean();

    const photos = sessions.flatMap((session) =>
      (session.photos || []).map((photo) => ({
        photoId: String(photo._id),
        sessionId: String(session._id),
        serialNumber: session.serialNumber,
        date: formatUtcDate(session.date),
        period: session.period,
        className: session.className,
        section: session.section,
        sessionType: session.sessionType,
        todaysTopic: session.todaysTopic,
        imageUrl: photo.imageUrl,
        publicId: photo.publicId,
        latitude: photo.latitude ?? null,
        longitude: photo.longitude ?? null,
        accuracy: photo.accuracy ?? null,
        capturedAt: photo.capturedAt ?? null,
        locationSource: photo.locationSource || 'unavailable',
        locationLabel: photo.locationLabel || '',
      }))
    );

    res.json({
      success: true,
      photos,
      total: photos.length,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteGalleryPhoto(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const session = await Session.findOne({ 'photos._id': id });
    if (!session) {
      throw new AppError('Photo not found', 404);
    }

    const targetPhoto = session.photos.find((p) => p._id?.toString() === id);
    if (!targetPhoto) {
      throw new AppError('Photo not found', 404);
    }

    const publicId = targetPhoto.publicId;
    session.photos = session.photos.filter((p) => p._id?.toString() !== id);
    await session.save();
    await deleteStoredImage(publicId);

    res.json({
      success: true,
      message: 'Photo removed from session and gallery',
    });
  } catch (err) {
    next(err);
  }
}
