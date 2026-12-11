
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import { getDatabaseStatus } from './config/db.js';
import { LOCAL_UPLOADS_DIR } from './config/cloudinary.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import galleryRoutes from './routes/galleryRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import aiRoutes from './routes/aiRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security middleware
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS configuration
  const allowedOrigins = env.clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('CORS policy blocked this origin'));
        }
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Global API rate limiter
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api', globalLimiter);

  // Authentication rate limiter
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many login attempts. Please try again later.',
    },
  });

  app.use('/api/v1/auth/login', authLimiter);

  // Serve fallback local uploads
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));

  // API root endpoint
  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      message: 'Welcome to ATL TRACKER API',
      service: 'ATL TRACKER',
      status: 'running',
      health: '/api/v1/health',
      version: '1.0.0',
    });
  });

  // API health check
  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'ATL TRACKER API',
      status: 'healthy',
      database: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // API routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/sessions', sessionRoutes);
  app.use('/api/v1/attendance', attendanceRoutes);
  app.use('/api/v1/calendar', calendarRoutes);
  app.use('/api/v1/gallery', galleryRoutes);
  app.use('/api/v1/progress', progressRoutes);
  app.use('/api/v1/ai', aiRoutes);

  // 404 handler
  app.use(notFoundHandler);

  // Global error handler
  app.use(errorHandler);

  return app;
}
