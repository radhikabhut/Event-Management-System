import { Router } from 'express';
import {
  getAdminEvents,
  getParticipants,
  getDashboardStats,
} from '../controllers/adminController.js';
import { protect, adminOnly } from '../middleware/auth.js';

/**
 * routes/admin.routes.js — Admin Dashboard Route Definitions
 *
 * Mounted at: /api/admin  (in app.js)
 *
 * ─── Router-level middleware ──────────────────────────────────────────────────
 *   Instead of adding protect + adminOnly to every route individually,
 *   we apply them ONCE at the router level using router.use().
 *   Every route registered on this router inherits both middleware.
 *
 *   This is cleaner and safer — impossible to accidentally create an
 *   admin route that forgets the auth middleware.
 *
 * ─── Separation from public event routes ─────────────────────────────────────
 *   Mounting at /api/admin clearly separates admin endpoints from
 *   user-facing endpoints in the URL space, making the API self-documenting.
 *   API consumers immediately know /admin routes require elevated privileges.
 */

const router = Router();

// ── Apply protect + adminOnly to ALL routes on this router ────────────────────
// These two middleware run before every handler below.
// protect  → verify JWT, attach req.user, check isActive + passwordChangedAt
// adminOnly → return 403 if req.user.role !== 'admin'
router.use(protect, adminOnly);

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /api/admin/stats
 *
 * High-level dashboard summary for the admin home page.
 * Returns in a single request (3 parallel aggregations):
 *   - Event counts broken down by status
 *   - Most popular event (highest confirmed registrations)
 *   - 5 most recent registrations across all admin's events
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: {
 *       events:              { total, published, draft, cancelled, completed },
 *       mostPopularEvent:    Event | null,
 *       recentRegistrations: [Registration (with event + user)]
 *     }
 *   }
 */
router.get('/stats', getDashboardStats);

/**
 * GET /api/admin/events
 *
 * Returns ALL events created by the requesting admin (all statuses).
 * Each event includes live registration statistics computed via aggregation:
 *   confirmedCount, cancelledCount, waitlistedCount,
 *   totalRegistrations, seatsRemaining, utilisationRate, isFull
 *
 * Unlike GET /api/events (public — published only, no stats),
 * this gives the admin the full picture of every event they manage.
 *
 * Query parameters:
 *   ?status=draft         → filter by event status
 *   ?sort=-createdAt      → sort field (default: newest first)
 *   ?page=1               → pagination
 *   ?limit=20             → results per page (max 100)
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: [Event (with registration stats)],
 *     meta: { total, page, limit, totalPages, hasNext, hasPrev }
 *   }
 * Response 401: Not authenticated
 * Response 403: Not an admin
 */
router.get('/events', getAdminEvents);

/**
 * GET /api/admin/events/:id/participants
 *
 * Returns the full participant list for a specific event.
 *
 * Access control:
 *   Only the admin who created the event can view its participants.
 *   (Checked inside the controller via event.createdBy comparison.)
 *
 * Each participant entry contains:
 *   participant.name          ← from User collection (joined via $lookup)
 *   participant.email         ← from User collection
 *   participant.joinedOn      ← when the user created their account
 *   registrationDate          ← alias for registeredAt (as per spec)
 *   status                    ← confirmed | cancelled | waitlisted
 *   notes                     ← special requests
 *   cancelledAt               ← populated if status = cancelled
 *
 * Query parameters:
 *   ?status=confirmed         → filter by registration status (default: all)
 *   ?search=john              → search by participant name or email
 *   ?sort=registeredAt        → sort field (default: oldest first / FIFO)
 *   ?page=1                   → pagination
 *   ?limit=50                 → results per page (max 200)
 *
 * Response 200:
 *   {
 *     success: true,
 *     data: [Participant],
 *     meta: {
 *       total, page, limit, totalPages,
 *       event: {
 *         title, capacity, confirmed, cancelled, waitlisted,
 *         seatsRemaining, utilisationRate
 *       }
 *     }
 *   }
 * Response 401: Not authenticated
 * Response 403: Not an admin OR not the event creator
 * Response 404: Event not found
 */
router.get('/events/:id/participants', getParticipants);

export default router;
