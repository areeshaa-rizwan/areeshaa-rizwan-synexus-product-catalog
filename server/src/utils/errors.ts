export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const Errors = {
  badRequest: (message: string, details?: unknown, code = 'BAD_REQUEST') =>
    new AppError(400, code, message, details),
  unauthorized: (message = 'Authentication required.', code = 'UNAUTHORIZED') =>
    new AppError(401, code, message),
  forbidden: (message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') =>
    new AppError(403, code, message),
  notFound: (message = 'Resource not found.', code = 'NOT_FOUND') =>
    new AppError(404, code, message),
  conflict: (message: string, code = 'CONFLICT', details?: unknown) =>
    new AppError(409, code, message, details),
  preconditionFailed: (
    message = 'This record was modified by someone else. Please reload and try again.',
    details?: unknown
  ) => new AppError(412, 'PRECONDITION_FAILED', message, details),
  preconditionRequired: (
    message = 'The If-Match header is required for this request.',
    details?: unknown
  ) => new AppError(428, 'PRECONDITION_REQUIRED', message, details),
  unprocessable: (message: string, details?: unknown, code = 'UNPROCESSABLE_ENTITY') =>
    new AppError(422, code, message, details),
  tooManyRequests: (message = 'Too many requests. Please try again later.') =>
    new AppError(429, 'RATE_LIMITED', message),
  serviceUnavailable: (message: string, code = 'SERVICE_UNAVAILABLE') =>
    new AppError(503, code, message),
  internal: (message = 'An unexpected error occurred.') =>
    new AppError(500, 'INTERNAL_ERROR', message)
};
