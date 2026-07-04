import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    /**
     * user — Reference to the User who registered.
     * Relationship: Registration →(many-to-one)→ User
     * An ObjectId foreign key linking back to the User collection.
     * Required so every registration is owned by a known account.
     *
     * Combined with `event` in a unique compound index (see below)
     * to enforce "one registration per user per event" at the DB level.
     */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Registration must belong to a user'],
    },

    /**
     * event — Reference to the Event being registered for.
     * Relationship: Registration →(many-to-one)→ Event
     * An ObjectId foreign key linking back to the Event collection.
     * Required — a registration without an event is meaningless.
     */
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Registration must be for an event'],
    },

    /**
     * status — Tracks the state of this registration.
     * 'confirmed' → user is successfully registered; seat is reserved.
     * 'cancelled' → user cancelled their spot; seat is freed.
     * 'waitlisted' → event is full; user is queued for a cancellation slot.
     *
     * Keeping cancelled records (instead of deleting them) preserves
     * the audit trail and allows re-registration logic if needed.
     */
    status: {
      type: String,
      enum: {
        values: ['confirmed', 'cancelled', 'waitlisted'],
        message: 'Status must be confirmed, cancelled, or waitlisted',
      },
      default: 'confirmed',
    },

    /**
     * registeredAt — The exact moment the user submitted their registration.
     * Stored separately from Mongoose's `createdAt` so it is semantically
     * explicit and can be used in "registered on <date>" UI labels and emails.
     * Defaults to now — set automatically, never supplied by the client.
     */
    registeredAt: {
      type: Date,
      default: Date.now,
    },

    /**
     * cancelledAt — Timestamp of when the registration was cancelled.
     * Null by default; populated only if the user or admin cancels.
     * Useful for analytics (e.g. how long before the event do users cancel?).
     */
    cancelledAt: {
      type: Date,
      default: null,
    },

    /**
     * notes — Optional free-text field for special requests or remarks.
     * Examples: "Vegetarian meal", "Wheelchair access needed".
     * Allows admins to accommodate individual attendee needs.
     */
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    /**
     * timestamps: true — Adds:
     *   createdAt → when the registration document was created (same as registeredAt).
     *   updatedAt → last time status or notes changed (useful for change history).
     */
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────

/**
 * Unique compound index on (user + event).
 * THE MOST CRITICAL CONSTRAINT in the schema.
 * Guarantees at the database level that the same user cannot register
 * for the same event twice — even under concurrent requests.
 * This is the join-table equivalent in a relational DB.
 */
registrationSchema.index({ user: 1, event: 1 }, { unique: true });

/**
 * Index on event alone — for the admin query:
 * "show me all registrations for event X"
 * Also used when counting registrations to enforce capacity.
 */
registrationSchema.index({ event: 1, status: 1 });

/**
 * Index on user alone — for the user dashboard query:
 * "show me all events this user has registered for"
 */
registrationSchema.index({ user: 1, status: 1 });

// ─── Pre-save Hook ────────────────────────────────────────────────────────────

/**
 * Stamp cancelledAt when status transitions to 'cancelled'.
 * This avoids having to pass cancelledAt from the controller
 * and ensures it is always accurately timestamped.
 */
registrationSchema.pre('save', function (next) {
  if (this.isModified('status') && this.status === 'cancelled') {
    this.cancelledAt = new Date();
  }
  next();
});

const Registration = mongoose.model('Registration', registrationSchema);

export default Registration;
