/**
 * utils/apiResponse.js — Standardised API Response Helpers
 *
 * Why this utility exists:
 *   Consistent response shapes make the frontend's life easier.
 *   Instead of writing res.status(200).json({ success: true, ... })
 *   differently in every controller, these helpers enforce a uniform
 *   envelope so every API response looks identical.
 *
 * Response envelope shape:
 *   {
 *     "success": true | false,
 *     "message": "Human-readable message",
 *     "data":    { ... }   // present on success
 *     "meta":    { ... }   // optional pagination info
 *   }
 */

/**
 * sendSuccess — Send a 2xx JSON response.
 * @param {Response} res        - Express response object
 * @param {number}   statusCode - HTTP status code (default 200)
 * @param {string}   message    - Human-readable success message
 * @param {*}        data       - Payload to return
 * @param {object}   meta       - Optional metadata (pagination, counts)
 */
export const sendSuccess = (res, statusCode = 200, message = 'Success', data = null, meta = null) => {
  const response = { success: true, message };
  if (data !== null) response.data = data;
  if (meta !== null) response.meta = meta;
  return res.status(statusCode).json(response);
};

/**
 * sendError — Send a 4xx / 5xx JSON response.
 * Prefer using next(err) + errorHandler for most cases.
 * Use this only when you need to return a manual error without throwing.
 * @param {Response} res        - Express response object
 * @param {number}   statusCode - HTTP status code (default 500)
 * @param {string}   message    - Human-readable error message
 */
export const sendError = (res, statusCode = 500, message = 'Internal Server Error') => {
  return res.status(statusCode).json({ success: false, message });
};

/**
 * AppError — Custom Error class for operational errors.
 * Use this when you want to throw an error with a specific HTTP status
 * from a service or controller and have errorHandler format it.
 *
 * Usage:
 *   throw new AppError('Event not found', 404);
 */
export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // flag to distinguish from programming errors
    Error.captureStackTrace(this, this.constructor);
  }
}
