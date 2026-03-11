const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

// Handle MongoDB CastError (invalid ObjectId)
const handleCastError = (err) =>
  new AppError(`Invalid ${err.path}: ${err.value}`, 400);

// Handle MongoDB duplicate key error
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];
  return new AppError(`Duplicate value for field '${field}': '${value}'.`, 409);
};

// Handle Mongoose validation errors
const handleValidationError = (err) => {
  const errors = Object.values(err.errors).map((e) => ({
    field: e.path,
    message: e.message,
  }));
  return new AppError('Validation failed.', 422, errors);
};

// Handle JWT errors
const handleJWTError = () => new AppError('Invalid token.', 401);
const handleJWTExpiredError = () =>
  new AppError('Token expired. Please log in again.', 401);

/**
 * Global error handling middleware.
 * Differentiates between operational errors and programming bugs.
 */
const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Log all errors with request context
  logger.error({
    message: err.message,
    statusCode: err.statusCode,
    stack: err.stack,
    requestId: req.requestId,
    path: req.path,
    method: req.method,
    orgId: req.orgId?.toString(),
    userId: req.user?._id?.toString(),
  });

  let error = { ...err, message: err.message };

  // Transform known Mongoose/JWT errors into AppErrors
  if (err.name === 'CastError') error = handleCastError(err);
  if (err.code === 11000) error = handleDuplicateKeyError(err);
  if (err.name === 'ValidationError') error = handleValidationError(err);
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  // Operational errors: send structured message
  if (error.isOperational) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.errors && { errors: error.errors }),
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  }

  // Programming errors: don't leak details in production
  if (process.env.NODE_ENV === 'production') {
    return res.status(500).json({
      success: false,
      message: 'Something went wrong. Please try again.',
    });
  }

  // Development: expose full error
  return res.status(500).json({
    success: false,
    message: err.message,
    stack: err.stack,
  });
};

module.exports = errorHandler;
