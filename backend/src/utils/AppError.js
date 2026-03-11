/**
 * Custom error class for operational errors.
 * Allows attaching HTTP status codes and structured error metadata.
 */
class AppError extends Error {
  constructor(message, statusCode, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    this.errors = errors; // Field-level validation errors

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
