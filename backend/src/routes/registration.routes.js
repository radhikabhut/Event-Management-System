import { Router } from 'express';
import {
  registerForEvent,
  cancelRegistration,
  getMyEvents,
  getEventAttendees,
} from '../controllers/registrationController.js';
import { protect, adminOnly } from '../middleware/auth.js';

/**
 * routes/registration.routes.js — Registration Route Definitions
 *
 * Mounted at: /api/registrations  (in app.js)
 *
 * ─── IMPORTANT: Route order ───────────────────────────────────────────────────
 *   Express matches routes top-to-bottom using the first match wins rule.
 *
 *   Problem: both /my-events and /:eventId are GET routes.
 *   If /:eventId is declared first, a request to /my-events would be
 *   matched with eventId = "my-events" — causing a CastError (invalid ObjectId).
 *
 *   Solution: Specific, static routes (my-events) must come BEFORE
 *   dynamic routes (/:eventId).
 *
 * ─── All routes require authentication ───────────────────────────────────────
 *   Registration is a user action — there are no public registration endpoints.
 *   All routes use protect middleware to enforce a valid JWT.
 */

const router = Router();

// ─── User Routes ──────────────────────────────────────────────────────────────

/**
 * GET /api/registrations/my-events
 *
 * Returns all events the authenticated user has registered for.
 * Supports filtering, sorting and pagination.
 *
 * Middleware:
 *   protect → verify JWT, attach req.user
 *
 * Query parameters:
 *   ?status=confirmed    → filter by registration status (default: confirmed)
 *   ?status=cancelled    → see cancelled registrations
 *   ?status=all          → see everything
 *   ?page=1              → pagination
 *   ?limit=10            → results per page
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: [Registration (with populated event)],
 *     meta: { total, page, limit, totalPages, hasNext, hasPrev }
 *   }
 *
 * ⚠️  MUST be declared BEFORE /:eventId to avoid "my-events" being treated as an ObjectId.
 */
router.get('/my-events', protect, getMyEvents);

/**
 * POST /api/registrations/:eventId
 *
 * Register the authenticated user for the event with the given eventId.
 *
 * Middleware:
 *   protect → verify JWT, attach req.user
 *
 * Business rules enforced (in order):
 *   1. Event must exist
 *   2. Event must be 'published'
 *   3. Event date must not have passed
 *   4. User must not already be 'confirmed' for this event
 *   5. Confirmed registration count must be < event.capacity
 *   (Rules 4 & 5 are enforced inside a MongoDB transaction)
 *
 * No request body required — user and event IDs come from JWT and URL param.
 *
 * Response 201:
 *   {
 *     success: true,
 *     data: { registration, seatsRemaining }
 *   }
 * Response 400: Event not published / past / full
 * Response 401: Not authenticated
 * Response 404: Event not found
 * Response 409: Already registered
 */
router.post('/:eventId', protect, registerForEvent);

/**
 * DELETE /api/registrations/:eventId/cancel
 *
 * Cancel the authenticated user's registration for an event.
 * Sets status to 'cancelled' (soft-cancel — record is preserved).
 * The freed seat is immediately available for the next registrant.
 *
 * Middleware:
 *   protect → verify JWT, attach req.user
 *
 * Business rules:
 *   1. Registration must exist and be 'confirmed' (not already cancelled)
 *   2. Event must not have already passed
 *
 * Response 200: { success: true, data: { registration } }
 * Response 400: Event already passed
 * Response 401: Not authenticated
 * Response 404: No active registration found
 */
router.delete('/:eventId/cancel', protect, cancelRegistration);

// ─── Admin Routes ─────────────────────────────────────────────────────────────

/**
 * GET /api/registrations/:eventId/attendees
 *
 * Get the full attendee list for a specific event.
 * Only the admin who created the event can access this.
 *
 * Middleware:
 *   protect   → verify JWT, attach req.user
 *   adminOnly → reject if role !== 'admin' (403)
 *
 * Query parameters:
 *   ?status=confirmed  → filter by registration status (default: all statuses)
 *   ?page=1            → pagination
 *   ?limit=50          → results per page (max 100)
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: [Registration (with populated user)],
 *     meta: {
 *       total, page, limit, totalPages,
 *       event: {
 *         title, capacity, confirmed, seatsRemaining,
 *         utilisationRate, cancelled, waitlisted
 *       }
 *     }
 *   }
 * Response 401: Not authenticated
 * Response 403: Not an admin OR not the event creator
 * Response 404: Event not found
 */
router.get('/:eventId/attendees', protect, adminOnly, getEventAttendees);

export default router;
