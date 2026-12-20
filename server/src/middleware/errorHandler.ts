import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

export function notFoundApiHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `API endpoint not found: ${req.method} ${req.originalUrl.split('?')[0]}`,
      requestId: req.requestId ?? ''
    }
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId ?? '';
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        requestId,
        ...(err.details !== undefined ? { details: err.details } : {})
      }
    });
    return;
  }

  // Handle MongoDB duplicate key errors cleanly
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyPattern = (err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
    const field = Object.keys(keyPattern)[0] ?? 'field';
    res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_KEY',
        message: `A record with this ${field} already exists.`,
        requestId,
        details: { field }
      }
    });
    return;
  }

  // Handle Mongoose validation / cast errors
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ID',
        message: `Invalid ${err.path} format.`,
        requestId
      }
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const fieldErrors: Record<string, string> = {};
    for (const [k, v] of Object.entries(err.errors)) {
      fieldErrors[k] = v.message;
    }
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed.',
        requestId,
        details: { fieldErrors }
      }
    });
    return;
  }

  // Handle malformed JSON body
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
        requestId
      }
    });
    return;
  }

  logger.error('Unhandled API error', {
    requestId,
    method: req.method,
    path: req.originalUrl,
    err
  });

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      requestId,
      message: env.isProduction
        ? 'An unexpected error occurred.'
        : err instanceof Error
          ? err.message
          : 'An unexpected error occurred.'
    }
  });
}
