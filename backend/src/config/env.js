/**
 * config/env.js — Environment Variable Validation & Centralisation
 *
 * Why this file exists:
 *   Reading process.env directly throughout the codebase has two problems:
 *   1. Silent failures — a typo in a key name (e.g. JWT_SECERT) returns
 *      `undefined` and the app breaks at runtime, not at startup.
 *   2. Scattered defaults — every file re-defines its own fallback value.
 *
 *   This module validates ALL required variables at startup (fail-fast),
 *   applies defaults, and exports a single frozen config object.
 *   Import `config` instead of `process.env` everywhere else.
 */

const requiredVars = [
  'MONGO_URI',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
];

/**
 * validateEnv — Call once at the very start of server.js.
 * Throws an error listing every missing variable so the developer
 * knows exactly what to add to their .env file.
 */
export const validateEnv = () => {
  const missing = requiredVars.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `❌ Missing required environment variables:\n  → ${missing.join('\n  → ')}\n` +
      `  Please check your .env file against .env.example`
    );
  }
};

/**
 * config — Centralised, typed config object.
 *
 * All process.env reads happen here.
 * The rest of the codebase imports from this object,
 * giving us a single source of truth with clear defaults.
 */
const config = {
  // ── Server ────────────────────────────────────────────────────────────────
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: process.env.NODE_ENV === 'production',

  // ── Database ──────────────────────────────────────────────────────────────
  mongoUri: process.env.MONGO_URI,

  // ── JWT ───────────────────────────────────────────────────────────────────
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  // ── CORS ──────────────────────────────────────────────────────────────────
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  // ── Email ─────────────────────────────────────────────────────────────────
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT, 10) || 587,
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },

  // ── File Upload ───────────────────────────────────────────────────────────
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 5 * 1024 * 1024, // 5 MB
};

export default config;
