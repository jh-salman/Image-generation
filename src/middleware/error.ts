import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors';
import { logger } from '../lib/logger';
import { isProduction } from '../config/env';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

function mapPrismaError(
  err: Prisma.PrismaClientKnownRequestError,
): { statusCode: number; code: string; message: string } {
  switch (err.code) {
    case 'P2002':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: `Unique constraint violation on ${(err.meta?.target as string[])?.join(', ') ?? 'field'}`,
      };
    case 'P2025':
      return { statusCode: 404, code: 'NOT_FOUND', message: 'Record not found' };
    case 'P2003':
      return { statusCode: 400, code: 'BAD_REQUEST', message: 'Related record not found' };
    default:
      return { statusCode: 400, code: 'DATABASE_ERROR', message: 'Database request failed' };
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = mapPrismaError(err);
    statusCode = mapped.statusCode;
    code = mapped.code;
    message = mapped.message;
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    code = 'BAD_REQUEST';
    message = 'Invalid database query';
  } else if (err instanceof Error) {
    message = err.message;
  }

  if (statusCode >= 500) {
    logger.error({ err, path: req.originalUrl }, 'Unhandled error');
  } else {
    logger.warn({ code, message, path: req.originalUrl }, 'Request error');
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(isProduction || statusCode < 500
        ? {}
        : { stack: err instanceof Error ? err.stack : undefined }),
    },
  });
}
