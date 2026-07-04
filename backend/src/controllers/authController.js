import { User } from '../models/index.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  attachTokenCookie,
} from '../services/token.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import catchAsync from '../utils/catchAsync.js';

/**
 * controllers/authController.js — Authentication Request Handlers
 *
 * Each controller function is wrapped in catchAsync() so any thrown error
 * or rejected promise is automatically forwarded to the global errorHandler.
 *
 * Controllers are deliberately thin:
 *   - They validate nothing (validators/auth.validator.js handles that).
 *   - They contain no business logic (services handle that).
 *   - They only orchestrate: call model/service → send response.
 */

// ─── Helper ───────────────────────────────────────────────────────────────────

/**
 * createAndSendTokens — Generates both tokens and sends the response.
 *
 * Why extracted as a helper?
 *   Both register and login need to do the same thing after success:
 *   create tokens and respond. DRY principle.
 *
 * Access token  → response body   (frontend stores in memory)
 * Refresh token → httpOnly cookie (frontend cannot read via JS)
 *
 * @param {object}   user       - Mongoose User document
 * @param {number}   statusCode - HTTP status (201 for register, 200 for login)
 * @param {string}   message    - Success message
 * @param {Response} res        - Express response object
 */
const createAndSendTokens = (user, statusCode, message, res) => {
  const accessToken  = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Set refresh token as httpOnly cookie
  attachTokenCookie(res, refreshToken);

  // Remove sensitive fields from the response payload
  const userPayload = {
    _id:       user._id,
    name:      user.name,
    email:     user.email,
    role:      user.role,
    createdAt: user.createdAt,
  };

  sendSuccess(res, statusCode, message, {
    user:        userPayload,
    accessToken, // client stores this in-memory (React state / context)
  });
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/**
 * register — POST /api/auth/register
 *
 * Creates a new user account.
 *
 * Flow:
 *   1. Check if the email is already taken.
 *   2. Create the user — bcrypt hashing happens automatically in User.pre('save').
 *   3. Issue tokens and respond with 201 Created.
 *
 * Why check email first instead of relying on the unique index error?
 *   We could catch the MongoServerError code 11000, but an explicit check
 *   gives a much clearer error message and avoids unnecessary DB writes.
 *
 * Security note:
 *   Role cannot be set via the request body — Joi's stripUnknown removes it.
 *   All new accounts are always 'user' by default (set in the schema).
 */
export const register = catchAsync(async (req, res, next) => {
  const { name, email, password } = req.body;

  // ── Step 1: Duplicate email check ─────────────────────────────────────────
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  // ── Step 2: Create user (pre-save hook hashes the password) ───────────────
  const user = await User.create({ name, email, password });

  // ── Step 3: Issue tokens and respond ──────────────────────────────────────
  createAndSendTokens(user, 201, 'Account created successfully.', res);
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * login — POST /api/auth/login
 *
 * Authenticates an existing user with email + password.
 *
 * Flow:
 *   1. Find user by email (include password field — it's select:false by default).
 *   2. Verify the password using bcrypt.compare via user.comparePassword().
 *   3. Check the account is active.
 *   4. Issue tokens and respond with 200 OK.
 *
 * Security note:
 *   We return the SAME generic error for both "email not found" and
 *   "wrong password". Separate messages would allow email enumeration attacks.
 */
export const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  // ── Step 1: Find user and explicitly include password ─────────────────────
  const user = await User.findOne({ email }).select('+password');

  // ── Step 2: Validate credentials (generic message prevents enumeration) ───
  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  // ── Step 3: Check account is not deactivated ──────────────────────────────
  if (!user.isActive) {
    return next(
      new AppError('Your account has been deactivated. Please contact support.', 403)
    );
  }

  // ── Step 4: Issue tokens and respond ──────────────────────────────────────
  createAndSendTokens(user, 200, 'Login successful.', res);
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * refreshToken — POST /api/auth/refresh
 *
 * Issues a new access token using a valid refresh token from the httpOnly cookie.
 *
 * Why do we need this?
 *   Access tokens are short-lived (7d default). When one expires, the user
 *   shouldn't need to log in again. The frontend calls this endpoint
 *   silently (using Axios interceptors) to get a fresh access token.
 *
 * Flow:
 *   1. Read refreshToken from the httpOnly cookie.
 *   2. Verify the refresh token.
 *   3. Fetch the user from DB.
 *   4. Issue a new access token (and rotate the refresh token for security).
 */
export const refreshToken = catchAsync(async (req, res, next) => {
  const token = req.cookies?.refreshToken;

  if (!token) {
    return next(new AppError('No refresh token found. Please log in.', 401));
  }

  // Verify the refresh token (throws JsonWebTokenError / TokenExpiredError on failure)
  const decoded = verifyRefreshToken(token);

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    return next(new AppError('Invalid session. Please log in again.', 401));
  }

  // Issue a fresh access token + rotate the refresh token
  createAndSendTokens(user, 200, 'Token refreshed successfully.', res);
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * logout — POST /api/auth/logout
 *
 * Clears the httpOnly refresh token cookie.
 *
 * Why POST, not GET?
 *   Logout is a state-changing action — GET is for safe/idempotent reads.
 *
 * Note on access tokens:
 *   JWTs cannot be server-side invalidated (stateless by design).
 *   The frontend must delete the in-memory access token on logout.
 *   The short expiry (7d) limits the attack window if a token is leaked.
 *   For stricter invalidation, a token blacklist (Redis) can be added later.
 */
export const logout = (req, res) => {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  });

  sendSuccess(res, 200, 'Logged out successfully.');
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * getMe — GET /api/auth/me
 *
 * Returns the currently authenticated user's profile.
 *
 * Why needed?
 *   On page refresh, the frontend loses in-memory state. This endpoint
 *   lets the app re-hydrate the user's profile using the stored access token
 *   (or a fresh one obtained via /refresh).
 *
 * req.user is populated by the protect middleware — no DB call needed here.
 */
export const getMe = catchAsync(async (req, res) => {
  // Re-fetch to get the latest data (req.user might be a few ms stale)
  const user = await User.findById(req.user._id);

  sendSuccess(res, 200, 'User profile fetched successfully.', { user });
});
