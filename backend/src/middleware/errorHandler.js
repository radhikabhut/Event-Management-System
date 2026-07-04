import config from '../config/env.js';

/**
 * middleware/errorHandler.js — Global Error Handling Middleware
 *
 * Why this middleware exists:
 *   Without a centralised error handler, every controller would need its
 *   own try/catch that manually builds an error response — lots of repeated
 *   code with inconsistent formats. This handler is the single place where
 *   ALL errors are caught, classified, and returned as a uniform JSON shape.
 *
 * How it works:
 *   Express identifies a middleware as an error handler when it has exactly
 *   4 parameters: (err, req, res, next). It is called whenever any middleware
 *   or route calls next(err) OR throws an async error via catchAsync().
 *
 * Error classification:
 *   Mongoose and JWT throw their own error types with specific names/codes.
 *   We detect those here and convert them to user-friendly messages so the
 *   frontend never sees raw database internals.
 */

// ─── Mongoose-specific Error Normalizers ──────────────────────────────────────

/**
 * handleCastError — Fires when an invalid MongoDB ObjectId is passed.
 * e.g. GET /api/events/not-a-valid-id
 * Mongoose throws a CastError with kind: 'ObjectId'.
 */
const handleCastError = (err) => {
  const error = new Error(`Invalid ${err.path}: ${err.value}`);
  error.statusCode = 400;
  return error;
};

/**
 * handleDuplicateKeyError — Fires on unique index violation.
 * e.g. registering with an email that already exists.
 * MongoDB error code 11000.
 */
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];
  const error = new Error(
    `Duplicate value for field "${field}": "${value}" already exists.`
  );
  error.statusCode = 409; // 409 Conflict
  return error;
};

/**
 * handleValidationError — Fires when a Mongoose schema validation fails.
 * e.g. required field missing, minlength violation, enum mismatch.
 * Collects ALL validation messages into one response.
 */
const handleValidationError = (err) => {
  const messages = Object.values(err.errors).map((e) => e.message);
  const error = new Error(`Validation failed: ${messages.join('. ')}`);
  error.statusCode = 400;
  return error;
};

/**
 * handleJWTError — Fires when the JWT signature is invalid or tampered.
 * e.g. someone sends a forged token.
 */
const handleJWTError = () => {
  const error = new Error('Invalid token. Please log in again.');
  error.statusCode = 401;
  return error;
};

/**
 * handleJWTExpiredError — Fires when a valid JWT has passed its expiry time.
 * e.g. token issued 7+ days ago.
 */
const handleJWTExpiredError = () => {
  const error = new Error('Your session has expired. Please log in again.');
  error.statusCode = 401;
  return error;
};

// ─── Main Error Handler ────────────────────────────────────────────────────────

const errorHandler = (err, req, res, next) => {
  // Normalise known error types
  let error = err;

  if (err.name === 'CastError')             error = handleCastError(err);
  if (err.code === 11000)                   error = handleDuplicateKeyError(err);
  if (err.name === 'ValidationError')       error = handleValidationError(err);
  if (err.name === 'JsonWebTokenError')     error = handleJWTError();
  if (err.name === 'TokenExpiredError')     error = handleJWTExpiredError();

  const statusCode = error.statusCode || 500;
  const message    = error.message    || 'Internal Server Error';

  // Always log the full error in development for debugging
  if (config.isDev) {
    console.error(`\n❌ [${req.method}] ${req.originalUrl}`);
    console.error(`   Status  : ${statusCode}`);
    console.error(`   Message : ${message}`);
    console.error(`   Stack   :\n${err.stack}\n`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    // Only expose the stack trace in development — never in production
    ...(config.isDev && { stack: err.stack }),
  });
};

export default errorHandler;
