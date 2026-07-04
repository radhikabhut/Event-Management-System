/**
 * middleware/notFound.js — 404 Not Found Handler
 *
 * Why this middleware exists:
 *   When a request hits Express and NO route matches its path/method,
 *   Express would silently return an empty 404 by default.
 *   This handler is placed AFTER all route definitions and turns that
 *   silent failure into a structured JSON error response — consistent
 *   with every other error in the API.
 *
 * Position in app.js:
 *   Registered AFTER all routers, BEFORE errorHandler.
 *   It creates an Error object and calls next(err) so the global
 *   errorHandler middleware formats and sends the final response.
 */

const notFound = (req, res, next) => {
  const error = new Error(
    `🔍 Route not found — [${req.method}] ${req.originalUrl}`
  );
  error.statusCode = 404;
  next(error); // hand off to errorHandler
};

export default notFound;
