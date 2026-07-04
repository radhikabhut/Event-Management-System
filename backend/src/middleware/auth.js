import { User } from '../models/index.js';
import { verifyAccessToken } from '../services/token.service.js';
import { AppError } from '../utils/apiResponse.js';
import catchAsync from '../utils/catchAsync.js';

/**
 * middleware/auth.js — Route Protection Middleware
 *
 * This file exports two middleware functions:
 *   1. protect    — verifies the JWT and attaches the user to req.user
 *   2. adminOnly  — checks that req.user has role === 'admin'
 *
 * Usage in routes:
 *   router.get('/admin-data', protect, adminOnly, controller.getData);
 *   router.get('/my-events',  protect, controller.getMyEvents);
 *
 * protect must ALWAYS run before adminOnly.
 */

// ─── 1. protect ───────────────────────────────────────────────────────────────

/**
 * protect — Authenticates the request using a Bearer JWT.
 *
 * Flow:
 *   1. Extract token from "Authorization: Bearer <token>" header.
 *   2. Verify the token's signature and expiry via verifyAccessToken().
 *      → If invalid: JsonWebTokenError  → errorHandler returns 401
 *      → If expired: TokenExpiredError  → errorHandler returns 401
 *   3. Fetch the full User document from DB.
 *      → Ensures the account still exists (not deleted after token was issued).
 *   4. Check if the user's password was changed after the token was issued.
 *      → Invalidates tokens that predate a password reset.
 *   5. Attach user to req.user for downstream middleware and controllers.
 *
 * Why fetch from DB on every request?
 *   The JWT payload could be stale — the user might have been deactivated
 *   or had their role changed. A DB fetch guarantees we always use
 *   the latest user state. The overhead is minimal with a DB index on _id.
 *
 * Why not store the full user in the token?
 *   Tokens are not revocable — if a user's role changes, a stale token
 *   would still carry the old role. Fetching from DB is the safe approach.
 */
export const protect = catchAsync(async (req, res, next) => {
  // ── Step 1: Extract token ──────────────────────────────────────────────────
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return next(
      new AppError('Access denied. No token provided. Please log in.', 401)
    );
  }

  // ── Step 2: Verify signature and expiry ───────────────────────────────────
  // verifyAccessToken throws JsonWebTokenError or TokenExpiredError on failure.
  // catchAsync forwards those to errorHandler which returns 401.
  const decoded = verifyAccessToken(token);

  // ── Step 3: Check the user still exists ───────────────────────────────────
  const currentUser = await User.findById(decoded.id).select('+passwordChangedAt');

  if (!currentUser) {
    return next(
      new AppError('The user associated with this token no longer exists.', 401)
    );
  }

  // ── Step 4: Check account is active ───────────────────────────────────────
  if (!currentUser.isActive) {
    return next(
      new AppError('Your account has been deactivated. Please contact support.', 403)
    );
  }

  // ── Step 5: Check if password was changed after the token was issued ───────
  if (currentUser.isPasswordChangedAfter(decoded.iat)) {
    return next(
      new AppError(
        'Your password was recently changed. Please log in again.',
        401
      )
    );
  }

  // ── Step 6: Attach user to request ────────────────────────────────────────
  req.user = currentUser; // available to all subsequent middleware & controllers
  next();
});

// ─── 2. adminOnly ─────────────────────────────────────────────────────────────

/**
 * adminOnly — Authorisation middleware (runs AFTER protect).
 *
 * Checks that the authenticated user has the 'admin' role.
 * Returns 403 Forbidden (not 401) because the user IS authenticated —
 * they just don't have permission for this resource.
 *
 * Usage:
 *   router.delete('/events/:id', protect, adminOnly, eventController.deleteEvent);
 */
export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next(); // user is an admin — allow through
  }

  return next(
    new AppError('Access denied. Admin privileges required.', 403)
  );
};

// ─── 3. optionalAuth ─────────────────────────────────────────────────────────

/**
 * optionalAuth — Like protect but non-blocking.
 *
 * Useful for public routes that show extra info when a user IS logged in.
 * e.g. GET /api/events — show "You are registered" badge if authenticated.
 *
 * If no token is present, req.user remains undefined and next() is called.
 * If a valid token is present, req.user is populated normally.
 * If an invalid token is present, the request still proceeds (graceful).
 */
export const optionalAuth = catchAsync(async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) return next(); // no token — continue as unauthenticated

  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.id);
    if (user && user.isActive) req.user = user;
  } catch {
    // Invalid or expired token — silently ignore, continue as unauthenticated
  }

  next();
});
