import { Router } from 'express';
import {
  getAllEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} from '../controllers/eventController.js';
import { protect, adminOnly, optionalAuth } from '../middleware/auth.js';
import {
  validate,
  createEventSchema,
  updateEventSchema,
} from '../validators/event.validator.js';

/**
 * routes/event.routes.js — Event Route Definitions
 *
 * Mounted at: /api/events  (in app.js)
 *
 * ─── Middleware chain reference ───────────────────────────────────────────────
 *
 *  Public:
 *    optionalAuth  → populate req.user IF a valid token is present
 *                    (allows frontend to mark events the user is registered for)
 *
 *  Protected (logged-in user):
 *    protect       → verify JWT, attach req.user, check isActive
 *
 *  Admin only:
 *    protect → adminOnly → validate(schema) → controller
 *
 * ─── Route order matters ──────────────────────────────────────────────────────
 *   Express matches routes top-to-bottom.
 *   Specific paths (/search, /my-events) must come BEFORE wildcard paths (/:id)
 *   otherwise /:id would match "search" as an ID.
 */

const router = Router();

// ─── Public Routes ────────────────────────────────────────────────────────────

/**
 * GET /api/events
 *
 * Returns a paginated list of events.
 *
 * Middleware:
 *   optionalAuth → sets req.user if logged in (used by frontend for registration status badge)
 *
 * Query parameters:
 *   ?search=keyword    → full-text search on title & description
 *   ?status=published  → filter by status (default: published)
 *   ?upcoming=true     → only future events
 *   ?page=1            → page number
 *   ?limit=10          → results per page (max 50)
 *   ?sort=date         → sort field (prefix with - for descending: -date)
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: [Event],
 *     meta: { total, page, limit, totalPages, hasNext, hasPrev }
 *   }
 */
router.get('/', optionalAuth, getAllEvents);

/**
 * GET /api/events/:id
 *
 * Returns the full details of a single event including:
 *   - createdBy (organiser name + email)
 *   - registrationCount (virtual — seats taken)
 *   - isFull (virtual — derived from count vs capacity)
 *
 * Middleware:
 *   optionalAuth → allows the frontend to check if the user is already registered
 *
 * Response 200: { success: true, data: Event }
 * Response 400: Invalid ObjectId format
 * Response 404: Event not found
 */
router.get('/:id', optionalAuth, getEventById);

// ─── Admin-Only Routes ────────────────────────────────────────────────────────

/**
 * POST /api/events
 *
 * Creates a new event. Admin only.
 *
 * Middleware chain:
 *   1. protect           → verify JWT, attach req.user
 *   2. adminOnly         → reject if role !== 'admin' (403)
 *   3. validate(schema)  → Joi validation, strip unknown fields
 *   4. createEvent       → persist to DB
 *
 * Expected body:
 *   {
 *     title:       string (3–120 chars, required)
 *     description: string (10–5000 chars, required)
 *     location:    string (2–200 chars, required)
 *     date:        ISO 8601 date string, must be future (required)
 *     capacity:    positive integer, max 100000 (required)
 *     image?:      valid URL string (optional)
 *     status?:     'draft' | 'published' | 'cancelled' | 'completed' (optional)
 *   }
 *
 * Response 201: { success: true, data: Event }
 * Response 400: Validation error
 * Response 401: Not authenticated
 * Response 403: Not an admin
 */
router.post('/',
  protect,
  adminOnly,
  validate(createEventSchema),
  createEvent
);

/**
 * PUT /api/events/:id
 *
 * Updates an existing event. Admin only.
 * Only the admin who created the event can update it.
 *
 * Middleware chain:
 *   1. protect           → verify JWT, attach req.user
 *   2. adminOnly         → reject if role !== 'admin' (403)
 *   3. validate(schema)  → Joi partial validation (.min(1) requires ≥1 field)
 *   4. updateEvent       → ownership check → capacity check → update
 *
 * Expected body: any subset of createEvent fields (at least one required)
 *
 * Response 200: { success: true, data: UpdatedEvent }
 * Response 400: Validation error OR capacity < current registrations
 * Response 401: Not authenticated
 * Response 403: Not an admin OR not the event creator
 * Response 404: Event not found
 */
router.put('/:id',
  protect,
  adminOnly,
  validate(updateEventSchema),
  updateEvent
);

/**
 * DELETE /api/events/:id
 *
 * Permanently deletes an event and ALL its registrations (cascade).
 * Admin only. Only the admin who created the event can delete it.
 *
 * Middleware chain:
 *   1. protect      → verify JWT, attach req.user
 *   2. adminOnly    → reject if role !== 'admin' (403)
 *   3. deleteEvent  → ownership check → cascade delete registrations → delete event
 *
 * Response 200: { success: true, message: 'Event ... deleted successfully.' }
 * Response 401: Not authenticated
 * Response 403: Not an admin OR not the event creator
 * Response 404: Event not found
 */
router.delete('/:id',
  protect,
  adminOnly,
  deleteEvent
);

export default router;
