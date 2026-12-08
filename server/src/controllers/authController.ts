import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env, isCloudinaryConfigured, isGeminiConfigured } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';
import { uploadImageBuffer, deleteStoredImage } from '../config/cloudinary.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { AUTH_COOKIE_NAME, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';

function getCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: (env.isProd ? 'none' : 'lax') as 'none' | 'lax',
    maxAge: maxAgeMs,
    path: '/',
  };
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { username, password, rememberMe } = loginSchema.parse(req.body);

    const user = await User.findOne({ username });
    if (!user) {
      throw new AppError('Invalid username or password', 401);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid username or password', 401);
    }

    const expiresIn = rememberMe ? '30d' : '1d';
    const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

    const token = jwt.sign(
      { userId: user._id.toString(), username: user.username },
      env.jwtSecret,
      { expiresIn }
    );

    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(maxAgeMs));
    res.json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        name: user.name,
        profileImage: user.profileImage || '',
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
  });
  res.json({ success: true, message: 'Logged out successfully' });
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authenticated' });
    return;
  }

  res.json({
    success: true,
    user: {
      id: req.user._id,
      username: req.user.username,
      name: req.user.name,
      profileImage: req.user.profileImage || '',
      createdAt: req.user.createdAt,
      updatedAt: req.user.updatedAt,
    },
  });
}

export async function changePassword(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Unauthorized', 401);

    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.user._id);
    if (!user) throw new AppError('User not found', 404);

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Current password is incorrect', 400);
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Unauthorized', 401);

    const parsed = updateProfileSchema.parse(req.body);
    const user = await User.findById(req.user._id);
    if (!user) throw new AppError('User not found', 404);

    user.name = parsed.name;

    if (req.file) {
      if (user.profileImage && user.profileImage.includes('/uploads/')) {
        const oldFile = user.profileImage.split('/uploads/').pop();
        if (oldFile) await deleteStoredImage(`local:${oldFile}`);
      }
      const uploaded = await uploadImageBuffer(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      user.profileImage = uploaded.imageUrl;
    }

    await user.save();
    res.json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        name: user.name,
        profileImage: user.profileImage || '',
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSystemStatus(
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const db = getDatabaseStatus();
    const totalSessions = await Session.countDocuments();
    res.json({
      success: true,
      status: {
        database: db,
        photoStorage: {
          provider: isCloudinaryConfigured() ? 'Cloudinary' : 'Local Storage Fallback',
          cloudinaryConfigured: isCloudinaryConfigured(),
        },
        ai: {
          provider: 'Google Gemini',
          configured: isGeminiConfigured(),
          model: env.geminiModel,
        },
        totalSessions,
        appVersion: '1.0.0',
      },
    });
  } catch (err) {
    next(err);
  }
}
