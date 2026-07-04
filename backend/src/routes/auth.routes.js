import { Router } from 'express';
import {
  register,
  login,
  logout,
  refreshToken,
  getMe,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate, registerSchema, loginSchema } from '../validators/auth.validator.js';
import rateLimit from 'express-rate-limit';

/**
 * routes/auth.routes.js — Authentication Route Definitions
 *
 * Why a separate router?
 *   Express Router creates a mini-app with its own middleware stack.
 *   Mounting it at '/api/auth' in app.js keeps route files focused
 *   and prevents auth middleware from leaking to other route files.
 *
 * Middleware chain per route:
 *   router.post('/register', [authLimiter], [validate(schema)], [controller])
 *   Each request passes through the array left-to-right.
 *   If any middleware calls next(err), the chain is aborted and
 *   the global errorHandler takes over.
 */

const router = Router();

// ─── Auth-specific Rate Limiter ───────────────────────────────────────────────

/**
 * authLimiter — Stricter rate limit for auth endpoints only.
 *
 * Why stricter than the global limiter?
 *   Login and register are the primary targets of brute-force and
 *   credential-stuffing attacks. 10 attempts per 15 minutes is
 *   lenient enough for real users but blocks automated attacks.
 *
 * The global limiter in app.js (100/15min) still applies on top.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: {
    success: false,
    message: 'Too many auth attempts. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders:   false,
});

// ─── Public Routes ────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 *
 * Middleware chain:
 *   1. authLimiter     → block brute force
 *   2. validate(...)   → Joi schema validation, strip unknown fields
 *   3. register        → create user, issue tokens
 *
 * Expected body: { name, email, password }
 * Response 201:  { user, accessToken }
 * Response 400:  Validation error
 * Response 409:  Email already exists
 */
router.post('/register',
  authLimiter,
  validate(registerSchema),
  register
);

/**
 * POST /api/auth/login
 *
 * Middleware chain:
 *   1. authLimiter     → block brute force
 *   2. validate(...)   → Joi schema validation
 *   3. login           → verify credentials, issue tokens
 *
 * Expected body: { email, password }
 * Response 200:  { user, accessToken }
 * Response 401:  Invalid credentials
 */
router.post('/login',
  authLimiter,
  validate(loginSchema),
  login
);

/**
 * POST /api/auth/refresh
 *
 * Reads the httpOnly refreshToken cookie and issues a new access token.
 * No body required — cookie is sent automatically by the browser.
 *
 * Response 200:  { user, accessToken }
 * Response 401:  Missing/invalid/expired refresh token
 */
router.post('/refresh', refreshToken);

// ─── Protected Routes (require valid access token) ────────────────────────────

/**
 * POST /api/auth/logout
 *
 * Requires authentication so we know who is logging out (for audit logs).
 * Clears the httpOnly refreshToken cookie.
 *
 * Response 200: { message: 'Logged out successfully.' }
 * Response 401: No/invalid token
 */
router.post('/logout', protect, logout);

/**
 * GET /api/auth/me
 *
 * Returns the currently authenticated user's full profile.
 * Used by the frontend to re-hydrate state after a page refresh.
 *
 * Response 200: { user }
 * Response 401: No/invalid token
 */
router.get('/me', protect, getMe);

export default router;
