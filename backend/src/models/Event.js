import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    /**
     * title — The public-facing name of the event.
     * Displayed on cards, banners, and detail pages.
     * Indexed for fast text search across all events.
     */
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },

    /**
     * description — Full rich-text content of the event.
     * Provides attendees all the details they need to decide
     * whether to register. Not indexed due to its variable length.
     */
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },

    /**
     * location — Physical venue or virtual meeting URL.
     * Could be "New York Convention Center" or a Zoom link.
     * Kept as a simple string for flexibility; can be extended
     * to an embedded GeoJSON object if map features are needed.
     */
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },

    /**
     * date — The scheduled date and time of the event (UTC).
     * Stored as a native Date for accurate timezone handling,
     * sorting, and filtering (e.g. "upcoming events" queries).
     * Validated to ensure events cannot be set in the past.
     */
    date: {
      type: Date,
      required: [true, 'Event date is required'],
      validate: {
        validator: function (value) {
          return value > new Date();
        },
        message: 'Event date must be in the future',
      },
    },

    /**
     * capacity — Maximum number of attendees allowed.
     * Used to gate registrations — once the count of Registration
     * documents for this event equals capacity, the event is "full".
     * min: 1 prevents creating events nobody can attend.
     */
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [100000, 'Capacity cannot exceed 100,000'],
    },

    /**
     * image — URL or relative path to the event's cover photo.
     * Stored as a string (cloud storage URL or local upload path).
     * Optional — a placeholder image should be shown on the frontend
     * when this field is absent.
     */
    image: {
      type: String,
      default: null,
    },

    /**
     * status — Lifecycle state of the event.
     * 'draft'     → saved but not yet visible to regular users.
     * 'published' → live and open for registrations.
     * 'cancelled' → event called off; existing registrations kept for records.
     * 'completed' → event has passed; useful for filtering history.
     */
    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'cancelled', 'completed'],
        message: 'Status must be draft, published, cancelled, or completed',
      },
      default: 'published',
    },

    /**
     * createdBy — Reference to the Admin User who created this event.
     * Relationship: Event →(many-to-one)→ User (admin)
     * Stored as an ObjectId foreign key.
     * Populated in queries to display the organiser's name/email.
     * required: true prevents orphan events with no owner.
     */
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Event must have a creator'],
    },
  },
  {
    /**
     * timestamps: true — Adds createdAt and updatedAt automatically.
     * createdAt → when the admin first saved the event.
     * updatedAt → last modification time (useful for "recently updated" feeds).
     */
    timestamps: true,
    /**
     * toJSON / toObject with virtuals: true — ensures the virtual
     * `registrationCount` is included in API responses.
     */
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────

/**
 * Text index on title + description — enables MongoDB full-text search
 * so users can search events by keyword.
 */
eventSchema.index({ title: 'text', description: 'text' });

/**
 * Compound index for the most common listing query:
 * "show all published events sorted by upcoming date"
 */
eventSchema.index({ status: 1, date: 1 });

/**
 * Index on createdBy — speeds up the admin dashboard query
 * "show all events I created".
 */
eventSchema.index({ createdBy: 1 });

// ─── Virtuals ─────────────────────────────────────────────────────────────────

/**
 * registrationCount — Virtual populate from the Registration collection.
 * Returns the number of approved registrations for this event without
 * storing a counter field that could get out of sync.
 *
 * Usage in controller:
 *   await Event.findById(id).populate('registrationCount');
 */
eventSchema.virtual('registrationCount', {
  ref: 'Registration',
  localField: '_id',
  foreignField: 'event',
  count: true, // returns a number instead of an array of documents
});

/**
 * isFull — Derived boolean.
 * True when registrationCount >= capacity.
 * Computed from virtuals; not stored in DB.
 * NOTE: Only accurate when registrationCount is populated.
 */
eventSchema.virtual('isFull').get(function () {
  if (this.registrationCount == null) return false;
  return this.registrationCount >= this.capacity;
});

const Event = mongoose.model('Event', eventSchema);

export default Event;
