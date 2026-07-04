import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    /**
     * name — Display name of the user.
     * Used across the UI and in email notifications.
     * Required to identify the person behind the account.
     */
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },

    /**
     * email — Primary unique identifier for authentication.
     * Stored in lowercase to prevent duplicate accounts from
     * case-insensitive variations (e.g. User@Mail.com vs user@mail.com).
     */
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    /**
     * password — Hashed password (bcrypt).
     * Never stored as plain text. The pre-save hook below
     * automatically hashes it before persisting to the database.
     * select: false ensures it is never returned in queries by default.
     */
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // excluded from all query results by default
    },

    /**
     * role — Determines access level across the application.
     * 'admin'  → can create, update, delete events and view all registrations.
     * 'user'   → can browse events and register for them.
     * Defaults to 'user' so no privilege escalation is possible on signup.
     */
    role: {
      type: String,
      enum: {
        values: ['user', 'admin'],
        message: 'Role must be either "user" or "admin"',
      },
      default: 'user',
    },

    /**
     * isActive — Soft-delete / account suspension flag.
     * Allows admins to deactivate accounts without destroying data.
     */
    isActive: {
      type: Boolean,
      default: true,
    },

    /**
     * passwordChangedAt — Tracks when the password was last changed.
     * Used to invalidate JWTs issued before this date, so stolen
     * tokens become worthless after a password reset.
     */
    passwordChangedAt: {
      type: Date,
    },
  },
  {
    /**
     * timestamps: true — Mongoose automatically adds:
     *   createdAt → when the document was first inserted
     *   updatedAt → when the document was last modified
     */
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────

// email already has unique: true which creates an index.
// Add a compound index if you need to query by role + isActive frequently.
userSchema.index({ role: 1, isActive: 1 });

// ─── Pre-save Hook ────────────────────────────────────────────────────────────

/**
 * Hash password before saving.
 * Only runs when the `password` field is modified (avoids re-hashing on
 * other field updates like name changes).
 * Salt rounds = 12 → good balance between security and performance.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// ─── Instance Methods ─────────────────────────────────────────────────────────

/**
 * comparePassword — Safely compares a plain-text candidate password
 * against the stored hash. Returns true if they match.
 * Always use this instead of bcrypt.compare() directly in controllers.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * isPasswordChangedAfter — Returns true if the password was changed
 * AFTER the JWT was issued, meaning the token should be invalidated.
 * @param {number} jwtIssuedAt — The `iat` field from the decoded JWT.
 */
userSchema.methods.isPasswordChangedAfter = function (jwtIssuedAt) {
  if (this.passwordChangedAt) {
    const changedAtTimestamp = Math.floor(
      this.passwordChangedAt.getTime() / 1000
    );
    return jwtIssuedAt < changedAtTimestamp;
  }
  return false; // password never changed
};

const User = mongoose.model('User', userSchema);

export default User;
