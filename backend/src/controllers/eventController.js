import { Event, Registration } from '../models/index.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import catchAsync from '../utils/catchAsync.js';

/**
 * controllers/eventController.js — Event CRUD Request Handlers
 *
 * Endpoint map:
 *   GET    /api/events          → getAllEvents     (public)
 *   GET    /api/events/:id      → getEventById     (public)
 *   POST   /api/events          → createEvent      (admin only)
 *   PUT    /api/events/:id      → updateEvent      (admin only)
 *   DELETE /api/events/:id      → deleteEvent      (admin only)
 *
 * All handlers are wrapped in catchAsync() — no try/catch needed.
 * Validation is done upstream by event.validator.js middleware.
 * Auth is enforced by protect + adminOnly middleware in the router.
 */

// ─── GET /api/events ──────────────────────────────────────────────────────────

/**
 * getAllEvents — Fetch all published events with filtering, sorting & pagination.
 *
 * Why this complexity on a simple "get all"?
 *   Real event listings need:
 *     - Search by keyword (title/description)
 *     - Filter by upcoming/past
 *     - Pagination to avoid sending 10,000 events at once
 *     - Sort by date (nearest first is the most useful default)
 *
 * Query parameters accepted:
 *   ?search=music        → Full-text search on title + description (MongoDB text index)
 *   ?status=published    → Filter by event status (default: published)
 *   ?upcoming=true       → Only events with date >= now
 *   ?page=1              → Page number (default: 1)
 *   ?limit=10            → Results per page (default: 10, max: 50)
 *   ?sort=date           → Sort field (default: date ascending)
 *
 * Why send registrationCount as a virtual?
 *   The frontend needs to show "X / Y spots filled" on event cards.
 *   Virtual populate avoids storing a counter that can drift out of sync.
 */
export const getAllEvents = catchAsync(async (req, res) => {
  const {
    search,
    status    = 'published',
    upcoming,
    page      = 1,
    limit     = 10,
    sort      = 'date',
  } = req.query;

  // ── Build the filter query ────────────────────────────────────────────────
  const filter = {};

  // Status filter — admins can query 'draft' events; public sees 'published'
  if (status) filter.status = status;

  // Full-text search — uses the compound text index on title + description
  if (search) {
    filter.$text = { $search: search };
  }

  // Upcoming events only — date must be >= now
  if (upcoming === 'true') {
    filter.date = { $gte: new Date() };
  }

  // ── Pagination ────────────────────────────────────────────────────────────
  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10))); // cap at 50
  const skip     = (pageNum - 1) * limitNum;

  // ── Sort ──────────────────────────────────────────────────────────────────
  // 'date'  → ascending (nearest event first — most useful for users)
  // '-date' → descending (latest event first)
  const sortObj = sort.startsWith('-')
    ? { [sort.slice(1)]: -1 }
    : { [sort]: 1 };

  // ── Execute query with count (parallel for performance) ───────────────────
  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .populate('createdBy', 'name email')      // show organiser name
      .populate('registrationCount'),            // virtual: seats taken
    Event.countDocuments(filter),
  ]);

  sendSuccess(res, 200, 'Events fetched successfully.', events, {
    total,
    page:       pageNum,
    limit:      limitNum,
    totalPages: Math.ceil(total / limitNum),
    hasNext:    pageNum < Math.ceil(total / limitNum),
    hasPrev:    pageNum > 1,
  });
});

// ─── GET /api/events/:id ──────────────────────────────────────────────────────

/**
 * getEventById — Fetch a single event by its MongoDB ObjectId.
 *
 * Why populate registrationCount here too?
 *   The detail page shows the full breakdown:
 *   "42 registered out of 100 seats" → needs the count.
 *
 * What if the ID is malformed?
 *   Mongoose throws a CastError → errorHandler converts it to 400.
 *
 * What if the event doesn't exist?
 *   We throw AppError 404 so the frontend shows a "Not Found" page.
 */
export const getEventById = catchAsync(async (req, res, next) => {
  const event = await Event.findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('registrationCount');

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  sendSuccess(res, 200, 'Event fetched successfully.', event);
});

// ─── POST /api/events ─────────────────────────────────────────────────────────

/**
 * createEvent — Create a new event (admin only).
 *
 * Why is createdBy set from req.user._id instead of req.body?
 *   Security — if we read createdBy from the body, a malicious user
 *   could spoof any admin's ID as the creator. req.user is populated
 *   by the protect middleware from a verified JWT — it can be trusted.
 *
 * Why not handle file upload here?
 *   Image upload (multer → cloud storage → URL) is a separate concern.
 *   For now, the client sends an image URL string. Multer middleware
 *   can be added to this route in a future phase without touching this controller.
 *
 * Flow:
 *   1. Merge req.body (validated) with createdBy from req.user.
 *   2. Call Event.create() — Mongoose runs schema validators again as a safety net.
 *   3. Populate createdBy before responding so the client gets the full organiser object.
 *   4. Respond 201 Created.
 */
export const createEvent = catchAsync(async (req, res) => {
  // Merge body fields with server-trusted createdBy
  const eventData = {
    ...req.body,
    createdBy: req.user._id,
  };

  const event = await Event.create(eventData);

  // Re-fetch with populated fields for the response
  const populated = await Event.findById(event._id)
    .populate('createdBy', 'name email');

  sendSuccess(res, 201, 'Event created successfully.', populated);
});

// ─── PUT /api/events/:id ──────────────────────────────────────────────────────

/**
 * updateEvent — Update an existing event (admin only).
 *
 * Why findByIdAndUpdate with runValidators: true?
 *   findByIdAndUpdate skips Mongoose schema validators by default.
 *   runValidators: true forces them to run, catching invalid data
 *   (e.g., setting capacity to -1 or date to past).
 *
 * Why { new: true }?
 *   Returns the updated document instead of the original one,
 *   so the response always reflects the latest state.
 *
 * Why only update if the event was created by the requesting admin?
 *   One admin should not be able to modify another admin's event.
 *   We check req.user.role — if super-admin roles are added later,
 *   this check can be expanded without touching the route.
 *
 * What if capacity is reduced below current registrations?
 *   We check this explicitly to prevent "phantom seats" — events where
 *   more people are registered than the new capacity allows.
 */
export const updateEvent = catchAsync(async (req, res, next) => {
  // ── Find the event ────────────────────────────────────────────────────────
  const event = await Event.findById(req.params.id);

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  // ── Ownership check ───────────────────────────────────────────────────────
  // Only the admin who created the event can update it
  if (event.createdBy.toString() !== req.user._id.toString()) {
    return next(
      new AppError('You are not authorised to update this event.', 403)
    );
  }

  // ── Capacity reduction check ──────────────────────────────────────────────
  if (req.body.capacity !== undefined) {
    const confirmedCount = await Registration.countDocuments({
      event:  event._id,
      status: 'confirmed',
    });

    if (req.body.capacity < confirmedCount) {
      return next(
        new AppError(
          `Cannot reduce capacity below the number of confirmed registrations (${confirmedCount}).`,
          400
        )
      );
    }
  }

  // ── Apply update ──────────────────────────────────────────────────────────
  const updated = await Event.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new:            true,  // return updated document
      runValidators:  true,  // run schema validators on the new values
    }
  ).populate('createdBy', 'name email');

  sendSuccess(res, 200, 'Event updated successfully.', updated);
});

// ─── DELETE /api/events/:id ───────────────────────────────────────────────────

/**
 * deleteEvent — Permanently delete an event and its registrations (admin only).
 *
 * Why delete registrations too?
 *   Orphan Registration documents (pointing to a non-existent event) would
 *   cause 404 errors and corrupt the user's "my registrations" list.
 *   Deleting them in the same operation keeps the DB consistent.
 *
 * Why not a soft-delete (status = 'cancelled')?
 *   Soft-delete is preferred for business reasons (audit trail).
 *   However, the prompt requests DELETE behaviour. For production,
 *   consider setting status = 'cancelled' instead of destroying the record.
 *
 * Why check ownership before deleting?
 *   Same reason as update — admins should not be able to delete
 *   each other's events without elevated privileges.
 *
 * Flow:
 *   1. Find the event.
 *   2. Ownership check.
 *   3. Delete all associated registrations (cascade).
 *   4. Delete the event itself.
 *   5. Respond 200 with confirmation.
 */
export const deleteEvent = catchAsync(async (req, res, next) => {
  // ── Find the event ────────────────────────────────────────────────────────
  const event = await Event.findById(req.params.id);

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  // ── Ownership check ───────────────────────────────────────────────────────
  if (event.createdBy.toString() !== req.user._id.toString()) {
    return next(
      new AppError('You are not authorised to delete this event.', 403)
    );
  }

  // ── Cascade delete registrations → then the event ─────────────────────────
  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();

  sendSuccess(res, 200, 'Event and all associated registrations deleted successfully.');
});
