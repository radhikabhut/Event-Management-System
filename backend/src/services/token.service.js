import jwt from 'jsonwebtoken';
import config from '../config/env.js';

/**
 * services/token.service.js — JWT Generation & Verification
 *
 * Why a dedicated service?
 *   Keeps all JWT logic in one place. If you ever switch from HS256 to RS256,
 *   or change token structure, you only edit this file — not every controller.
 */

// ─── Token Generation ─────────────────────────────────────────────────────────

/**
 * generateAccessToken — Creates a short-lived JWT access token.
 *
 * Payload contains the minimal user info needed to identify and authorise
 * the user on each request without hitting the database.
 *
 * @param {object} user - Mongoose User document
 * @returns {string}    - Signed JWT string
 */
export const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id:    user._id,    // Used to fetch the full user in the protect middleware
      email: user.email,  // Useful for logging / debugging without a DB call
      role:  user.role,   // Used by adminOnly middleware for role checks
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn } // default: '7d'
  );
};

/**
 * generateRefreshToken — Creates a long-lived refresh token.
 *
 * Refresh tokens allow issuing new access tokens without re-login.
 * They carry only the user ID — minimal surface area if intercepted.
 *
 * @param {object} user - Mongoose User document
 * @returns {string}    - Signed refresh JWT string
 */
export const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user._id },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiresIn } // default: '30d'
  );
};

/**
 * verifyAccessToken — Verifies and decodes an access token.
 *
 * Throws JsonWebTokenError  → if the token is invalid / tampered.
 * Throws TokenExpiredError  → if the token has expired.
 * Both error types are caught by errorHandler.js automatically.
 *
 * @param {string} token - JWT string from Authorization header
 * @returns {object}     - Decoded payload { id, email, role, iat, exp }
 */
export const verifyAccessToken = (token) => {
  return jwt.verify(token, config.jwt.secret);
};

/**
 * verifyRefreshToken — Verifies and decodes a refresh token.
 *
 * @param {string} token - Refresh JWT string
 * @returns {object}     - Decoded payload { id, iat, exp }
 */
export const verifyRefreshToken = (token) => {
  return jwt.verify(token, config.jwt.refreshSecret);
};

/**
 * attachTokenCookie — Sends the refresh token as an httpOnly cookie.
 *
 * Why a cookie instead of the response body?
 *   httpOnly cookies cannot be read by JavaScript — they are immune to
 *   XSS attacks. The refresh token never touches client JS code.
 *   The access token (short-lived) goes in the response body and is
 *   stored in memory (not localStorage) on the frontend.
 *
 * @param {Response} res   - Express response object
 * @param {string}   token - Refresh JWT string
 */
export const attachTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,                          // not accessible via document.cookie
    secure:   config.isProd,                 // HTTPS only in production
    sameSite: 'strict',                      // CSRF protection
    maxAge:   30 * 24 * 60 * 60 * 1000,     // 30 days in ms
  });
};
