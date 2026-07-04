/**
 * server.js — Application Entry Point
 *
 * Why separate from app.js?
 *   This file owns the HTTP server lifecycle only:
 *     1. Load environment variables (must be FIRST)
 *     2. Validate required variables (fail-fast)
 *     3. Connect to MongoDB
 *     4. Start the HTTP server
 *     5. Handle graceful shutdown (SIGTERM / SIGINT)
 *
 *   app.js owns the Express configuration (middleware, routes).
 *   Keeping them apart lets test suites import `app` via supertest
 *   without binding to a real TCP port.
 */

// ─── Step 1: Load .env BEFORE any other import ───────────────────────────────
// dotenv must run first so process.env is populated when config/env.js reads it.
import 'dotenv/config';

// ─── Step 2: Validate required environment variables ─────────────────────────
import { validateEnv } from './config/env.js';
validateEnv(); // throws & exits if any required variable is missing

// ─── Step 3: Import app and dependencies AFTER env is ready ──────────────────
import app from './app.js';
import connectDB from './config/db.js';
import config from './config/env.js';

// ─── Step 4: Connect to MongoDB ───────────────────────────────────────────────
await connectDB();

// ─── Step 5: Start HTTP Server ────────────────────────────────────────────────
const server = app.listen(config.port, () => {
  console.log(
    `🚀 EMS Server running in [${config.nodeEnv}] mode on port ${config.port}`
  );
  console.log(`   Local: http://localhost:${config.port}/api/health`);
});

// ─── Step 6: Graceful Shutdown ────────────────────────────────────────────────

/**
 * gracefulShutdown — Closes the HTTP server and DB connection cleanly.
 *
 * Why graceful shutdown?
 *   A hard kill (SIGKILL) drops in-flight requests mid-response and can
 *   leave DB write operations incomplete. Graceful shutdown:
 *     1. Stops accepting new connections
 *     2. Waits for in-flight requests to finish (up to the server's timeout)
 *     3. Closes the Mongoose connection cleanly
 *   This is critical for zero-downtime deployments (Docker, Kubernetes).
 *
 * @param {string} signal - The OS signal that triggered the shutdown.
 */
const gracefulShutdown = (signal) => {
  console.log(`\n🔴 ${signal} received. Shutting down gracefully...`);

  server.close(async () => {
    console.log('   HTTP server closed.');
    try {
      const mongoose = await import('mongoose');
      await mongoose.default.connection.close();
      console.log('   MongoDB connection closed.');
      console.log('   Goodbye! 👋\n');
      process.exit(0);
    } catch (err) {
      console.error('   Error during shutdown:', err.message);
      process.exit(1);
    }
  });

  // Force-exit if graceful shutdown takes more than 10 seconds
  setTimeout(() => {
    console.error('   Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000);
};

// SIGTERM — sent by Docker / Kubernetes / process managers (PM2) to stop the app
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// SIGINT — sent when developer presses Ctrl+C in terminal
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

/**
 * unhandledRejection — Catches Promise rejections that were not .catch()-ed.
 * e.g. a forgotten await inside an async function.
 * Logs the error and closes the server — better than silently corrupted state.
 */
process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Promise Rejection:', reason);
  gracefulShutdown('unhandledRejection');
});

/**
 * uncaughtException — Catches synchronous errors thrown outside of
 * try/catch blocks. The process MUST exit after this — the app state
 * is considered undefined / corrupted.
 */
process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught Exception:', error.message);
  console.error(error.stack);
  process.exit(1);
});
