/**
 * Custom error classes for consistent HTTP error handling.
 * Use these in routes/services; the global error handler maps them to status codes and JSON.
 */

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 500,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'AppError';
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad request', code?: string) {
    super(message, 400, code ?? 'BAD_REQUEST');
    this.name = 'BadRequestError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized', code?: string) {
    super(message, 401, code ?? 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden', code?: string) {
    super(message, 403, code ?? 'FORBIDDEN');
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Not found', code?: string) {
    super(message, 404, code ?? 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class SorobanError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 502, code ?? 'SOROBAN_ERROR');
    this.name = 'SorobanError';
  }
}

export class SorobanNetworkError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 503, code ?? 'SOROBAN_NETWORK_ERROR');
    this.name = 'SorobanNetworkError';
  }
}

export class SorobanValidationError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 400, code ?? 'SOROBAN_VALIDATION_ERROR');
    this.name = 'SorobanValidationError';
  }
}

export class SorobanInsufficientFundsError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 402, code ?? 'SOROBAN_INSUFFICIENT_FUNDS');
    this.name = 'SorobanInsufficientFundsError';
  }
}

export class SorobanRateLimitError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 429, code ?? 'SOROBAN_RATE_LIMIT');
    this.name = 'SorobanRateLimitError';
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
