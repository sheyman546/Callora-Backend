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
<<<<<<< Updated upstream
  constructor(message: string, code?: string) {
    super(message, 502, code ?? 'SOROBAN_ERROR');
    this.name = 'SorobanError';
  }
}

export class SorobanNetworkError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 503, code ?? 'SOROBAN_NETWORK_ERROR');
=======
  constructor(
    message: string,
    public readonly sorobanCode: string,
    public readonly originalError?: unknown
  ) {
    super(message, 503, `SOROBAN_${sorobanCode}`);
    this.name = 'SorobanError';
    Object.setPrototypeOf(this, SorobanError.prototype);
  }
}

export class SorobanNetworkError extends SorobanError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'NETWORK_ERROR', originalError);
>>>>>>> Stashed changes
    this.name = 'SorobanNetworkError';
  }
}

<<<<<<< Updated upstream
export class SorobanValidationError extends AppError {
  constructor(message: string, code?: string) {
    super(message, 400, code ?? 'SOROBAN_VALIDATION_ERROR');
=======
export class SorobanSimulationError extends SorobanError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'SIMULATION_ERROR', originalError);
    this.name = 'SorobanSimulationError';
  }
}

export class SorobanContractError extends SorobanError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'CONTRACT_ERROR', originalError);
    this.name = 'SorobanContractError';
  }
}

export class SorobanTimeoutError extends SorobanError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'TIMEOUT_ERROR', originalError);
    this.name = 'SorobanTimeoutError';
  }
}

export class SorobanValidationError extends SorobanError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'VALIDATION_ERROR', originalError);
>>>>>>> Stashed changes
    this.name = 'SorobanValidationError';
  }
}

<<<<<<< Updated upstream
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

=======
>>>>>>> Stashed changes
export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

export function isSorobanError(err: unknown): err is SorobanError {
  return err instanceof SorobanError;
}
