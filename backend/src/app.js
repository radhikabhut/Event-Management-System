import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

import config from './config/env.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

// ── Route Imports ──────────────────────────────────────────────────────────────
import authRoutes         from './routes/auth.routes.js';
import eventRoutes        from './routes/event.routes.js';
import registrationRoutes from './routes/registration.routes.js';
import adminRoutes        from './routes/admin.routes.js';

/**
 * app.js — Express Application Factory
 *
 * Why separate from server.js?
 *   server.js owns the HTTP server lifecycle (listen/shutdown).
 *   app.js owns the Express app — middleware, routes, and error handling.
 *   Keeping them apart means you can import `app` in tests without
 *   starting a real HTTP server (supertest pattern).
 *
 * Middleware order matters:
 *   1. Security (helmet, cors, rate-limiter) — reject bad requests first
 *   2. Logging (morgan)                      — log every request
 *   3. Body parsing (express.json)           — parse request bodies
 *   4. Routes                                — handle business logic
 *   5. 404 handler                           — catch unmatched routes
 *   6. Error handler                         — format all errors
 */

const app = express();

// ─── 1. Security Middleware ───────────────────────────────────────────────────

/**
 * helmet — Sets ~15 security-related HTTP response headers automatically.
 * Protects against clickjacking (X-Frame-Options), MIME sniffing
 * (X-Content-Type-Options), XSS (Content-Security-Policy), and more.
 * Should be the FIRST middleware to run.
 */
app.use(helmet());

/**
 * cors — Cross-Origin Resource Sharing.
 * Allows the React frontend (running on a different port/domain)
 * to make API calls. Restricting to `clientUrl` blocks unwanted
 * origins in production.
 *
 * credentials: true — required to send/receive cookies and
 * Authorization headers from the frontend.
 */
app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

/**
 * express-rate-limit — Limits each IP to 100 requests per 15 minutes
 * on all /api/* routes.
 * Protects against brute-force attacks on auth endpoints and
 * general API abuse. The auth routes layer on a tighter limiter.
 */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,  // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again after 15 minutes.',
  },
});
app.use('/api', globalLimiter);

// ─── 2. Logging Middleware ────────────────────────────────────────────────────

/**
 * morgan — HTTP request logger.
 * 'dev'      format in development → colourised, concise one-liners.
 * 'combined' format in production  → standard Apache log format,
 *            suitable for ingestion by log aggregators (Datadog, CloudWatch).
 */
app.use(morgan(config.isDev ? 'dev' : 'combined'));

// ─── 3. Body Parsing Middleware ───────────────────────────────────────────────

/**
 * express.json — Parses incoming requests with a JSON body.
 * limit: '10kb' prevents JSON body payload attacks (sending huge JSON blobs).
 */
app.use(express.json({ limit: '10kb' }));

/**
 * cookie-parser — Parses Cookie header into req.cookies.
 * Required so the /api/auth/refresh endpoint can read the httpOnly
 * refreshToken cookie sent automatically by the browser.
 */
app.use(cookieParser());

/**
 * express.urlencoded — Parses URL-encoded form data (from HTML forms).
 * extended: false uses the classic querystring library (no nested objects).
 */
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// ─── 4. Health Check ─────────────────────────────────────────────────────────

/**
 * GET /api/health — Quick liveness probe.
 * Used by Docker HEALTHCHECK, load balancers, and uptime monitors
 * to verify the service is running without hitting the DB.
 */
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: '🟢 EMS API is running',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

// ─── 5. API Routes ────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/events',        eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/admin',         adminRoutes);

// ─── 6. 404 — Not Found Handler ──────────────────────────────────────────────
// Catches any request that didn't match a route above.
app.use(notFound);

// ─── 7. Global Error Handler ─────────────────────────────────────────────────
// Must be LAST. Express identifies it by its 4-argument signature (err,req,res,next).
app.use(errorHandler);

export default app;
