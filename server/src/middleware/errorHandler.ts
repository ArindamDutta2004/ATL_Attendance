import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ success: false, message: 'API route not found' });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: err.errors[0]?.message || 'Validation failed',
      errors: err.errors,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  const anyErr = err as { name?: string; message?: string; code?: number };
  if (anyErr?.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      message: anyErr.message || 'Database validation failed',
    });
    return;
  }

  if (anyErr?.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'Duplicate record conflict',
    });
    return;
  }

  if (anyErr?.message?.includes('Only image files')) {
    res.status(400).json({
      success: false,
      message: anyErr.message,
    });
    return;
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}
