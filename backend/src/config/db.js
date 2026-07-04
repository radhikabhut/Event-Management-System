import mongoose from 'mongoose';

/**
 * connectDB — Establishes a connection to MongoDB using Mongoose.
 *
 * Why a dedicated function?
 *   Keeps the connection logic isolated from server.js so it can be
 *   independently tested, retried, or swapped for a test DB in CI.
 *
 * Why async/await instead of callbacks?
 *   Cleaner error propagation — if the connection fails, the thrown
 *   error bubbles up to server.js which exits the process gracefully.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // These options suppress Mongoose deprecation warnings
      // and ensure a stable connection pool.
      serverSelectionTimeoutMS: 5000, // fail fast if DB unreachable
      socketTimeoutMS: 45000,         // close idle sockets after 45s
    });

    console.log(
      `✅ MongoDB Connected: ${conn.connection.host} — DB: ${conn.connection.name}`
    );
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    // Exit with failure code so process managers (PM2, Docker) restart the app
    process.exit(1);
  }
};

// ─── Connection Event Listeners ───────────────────────────────────────────────

/**
 * 'disconnected' fires if the connection drops mid-run (e.g. network blip).
 * Mongoose will auto-reconnect by default, but logging alerts us immediately.
 */
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
});

/**
 * 'reconnected' confirms Mongoose successfully re-established the connection.
 */
mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB reconnected.');
});

export default connectDB;
