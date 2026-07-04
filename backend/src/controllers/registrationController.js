import mongoose from 'mongoose';
import { Event, Registration } from '../models/index.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import catchAsync from '../utils/catchAsync.js';

/**
 * controllers/registrationController.js — Event Registration Handlers
 *
 * Endpoint map:
 *   POST   /api/registrations/:eventId         → registerForEvent  (auth user)
 *   DELETE /api/registrations/:eventId/cancel  → cancelRegistration (auth user)
 *   GET    /api/registrations/my-events        → getMyEvents        (auth user)
 *   GET    /api/registrations/:eventId/attendees → getEventAttendees (admin)
 *
 * ─── Core Business Rules ──────────────────────────────────────────────────────
 *
 *  Rule 1 — Event must exist and be published.
 *            Draft/cancelled/completed events cannot be registered for.
 *
 *  Rule 2 — Event cannot be in the past.
 *            Prevents registrations after the event date has passed.
 *
 *  Rule 3 — No duplicate registrations.
 *            The unique compound index { user, event } on the Registration
 *            model enforces this atomically at the DB level.
 *            We check first for a cleaner error message, but the index
 *            is the true safety net even under concurrent requests.
 *
 *  Rule 4 — Capacity must not be exceeded.
 *            We count ONLY 'confirmed' registrations (not cancelled/waitlisted)
 *            to determine available seats.
 *
 *  Rule 5 — Race condition safety.
 *            Both Rule 3 and Rule 4 use a MongoDB transaction so that
 *            "count check → create" is atomic. Without a transaction,
 *            two concurrent requests could both pass the capacity check
 *            and both succeed, creating one over-capacity registration.
 */

// ─── POST /api/registrations/:eventId ────────────────────────────────────────

/**
 * registerForEvent — Register the authenticated user for an event.
 *
 * Full business logic flow:
 *
 *   Step 1 — Fetch and validate the event
 *     Ensures the event exists, is published (visible & open), and has not
 *     already passed. These checks happen outside the transaction because
 *     they are read-only and do not need to be atomic with the write.
 *
 *   Step 2 — Open a MongoDB session & transaction
 *     A session groups the countDocuments + create into one atomic unit.
 *     If any step fails, the session.abortTransaction() rolls back everything.
 *     This is the correct solution for the TOCTOU (time-of-check-to-time-of-use)
 *     race condition that exists between "checking capacity" and "creating the record".
 *
 *   Step 3 — Duplicate registration check (inside transaction)
 *     Queries Registration for { user, event } with this session attached.
 *     Returns 409 if the user has an existing 'confirmed' registration.
 *     Note: we check for 'confirmed' only — a previously cancelled user CAN re-register.
 *
 *   Step 4 — Capacity check (inside transaction)
 *     Counts all 'confirmed' registrations for the event.
 *     Returns 400 if count >= event.capacity.
 *     By running inside the same transaction, this count is consistent
 *     with the session — no other committed write can sneak in between.
 *
 *   Step 5 — Create the Registration document
 *     The unique compound index { user, event } is the final atomic guard.
 *     Even if two requests somehow pass all checks simultaneously,
 *     only one INSERT will succeed; the other throws a duplicate key error
 *     (code 11000) which errorHandler converts to a 409.
 *
 *   Step 6 — Commit and respond
 *     On success, commit the transaction and return the populated registration.
 */
export const registerForEvent = catchAsync(async (req, res, next) => {
  const { eventId } = req.params;
  const userId = req.user._id;

  // ── Step 1: Validate the event ─────────────────────────────────────────────
  const event = await Event.findById(eventId);

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  if (event.status !== 'published') {
    return next(
      new AppError(
        `Registration is not open for this event. Current status: "${event.status}".`,
        400
      )
    );
  }

  if (event.date < new Date()) {
    return next(
      new AppError('Cannot register for an event that has already passed.', 400)
    );
  }

  // ── Step 2: Detect if MongoDB is running as a Replica Set ──────────────────
  // Standalone installations (Single topology) do not support transactions.
  const topologyType = mongoose.connection.client?.topology?.description?.type;
  const isReplicaSet = topologyType === 'ReplicaSetWithPrimary' || 
                       topologyType === 'Sharded' || 
                       topologyType === 'ReplicaSetNoPrimary';

  let useTransaction = false;
  let session = null;

  if (isReplicaSet) {
    try {
      session = await mongoose.startSession();
      session.startTransaction();
      useTransaction = true;
    } catch (err) {
      console.warn('⚠️ Failed to start MongoDB transaction session:', err.message);
      useTransaction = false;
      session = null;
    }
  } else {
    console.warn(`⚠️ MongoDB is running as ${topologyType || 'standalone'}. Transactions are disabled.`);
  }

  try {
    // ── Step 3: Duplicate registration check ────────────────────────────────
    const existingRegistration = await Registration.findOne({
      user: userId,
      event: eventId,
      status: 'confirmed',
    }).session(useTransaction ? session : null);

    if (existingRegistration) {
      if (useTransaction) {
        await session.abortTransaction();
        session.endSession();
      }
      return next(
        new AppError('You are already registered for this event.', 409)
      );
    }

    // ── Step 4: Capacity check ───────────────────────────────────────────────
    const confirmedCount = await Registration.countDocuments(
      { event: eventId, status: 'confirmed' }
    ).session(useTransaction ? session : null);

    if (confirmedCount >= event.capacity) {
      if (useTransaction && session) {
        await session.abortTransaction();
        session.endSession();
      }
      return next(
        new AppError(
          `This event is full. All ${event.capacity} seats have been taken.`,
          400
        )
      );
    }

    // ── Step 5: Create registration ──────────────────────────────────────────
    let registration;
    if (useTransaction) {
      const [newReg] = await Registration.create(
        [{ user: userId, event: eventId }],
        { session }
      );
      registration = newReg;
    } else {
      registration = await Registration.create({ user: userId, event: eventId });
    }

    // ── Step 6: Commit transaction ───────────────────────────────────────────
    if (useTransaction && session) {
      await session.commitTransaction();
      session.endSession();
    }
 
    // Populate the response with event and user details
    await registration.populate([
      { path: 'event', select: 'title date location capacity status' },
      { path: 'user',  select: 'name email' },
    ]);
 
    // Calculate remaining seats for the response (after this registration)
    const remainingSeats = event.capacity - (confirmedCount + 1);
 
    sendSuccess(res, 201, 'Successfully registered for the event.', {
      registration,
      seatsRemaining: remainingSeats,
    });
 
  } catch (error) {
    // Roll back on any unexpected error
    if (useTransaction && session) {
      try {
        await session.abortTransaction();
        session.endSession();
      } catch (abortErr) {
        console.error('Failed to abort transaction:', abortErr.message);
      }
    }
 
    // Re-throw so catchAsync → errorHandler formats the response
    throw error;
  }
});

// ─── DELETE /api/registrations/:eventId/cancel ────────────────────────────────

/**
 * cancelRegistration — Cancel the user's registration for an event.
 *
 * Business logic:
 *
 *   Rule 1 — You can only cancel your OWN registration.
 *             We look up by { user: req.user._id, event: eventId }
 *             so one user can never cancel another's booking.
 *
 *   Rule 2 — Can only cancel a 'confirmed' registration.
 *             Prevents double-cancellation (idempotency) and cancelling
 *             something that's already been cancelled.
 *
 *   Rule 3 — Cannot cancel after the event has passed.
 *             No-ops after the event date serve no purpose and could
 *             confuse attendance records.
 *
 *   Rule 4 — Status is set to 'cancelled', NOT deleted.
 *             Preserves the audit trail. The pre-save hook on Registration
 *             automatically stamps cancelledAt when status → 'cancelled'.
 *
 *   Rule 5 — The freed seat is immediately available again.
 *             Since capacity is enforced by counting 'confirmed' registrations,
 *             setting status to 'cancelled' instantly frees up the seat
 *             for the next person — no counter field to update.
 */
export const cancelRegistration = catchAsync(async (req, res, next) => {
  const { eventId } = req.params;
  const userId = req.user._id;

  // ── Find the registration belonging to this user for this event ────────────
  const registration = await Registration.findOne({
    user:   userId,
    event:  eventId,
    status: 'confirmed',
  });

  if (!registration) {
    return next(
      new AppError(
        'No active registration found for this event. You may not be registered or already cancelled.',
        404
      )
    );
  }

  // ── Prevent cancellation of past events ────────────────────────────────────
  const event = await Event.findById(eventId).select('date title');

  if (event && event.date < new Date()) {
    return next(
      new AppError('Cannot cancel a registration for an event that has already passed.', 400)
    );
  }

  // ── Set status to 'cancelled' (pre-save hook stamps cancelledAt) ───────────
  registration.status = 'cancelled';
  await registration.save();

  await registration.populate([
    { path: 'event', select: 'title date location' },
    { path: 'user',  select: 'name email' },
  ]);

  sendSuccess(res, 200, 'Registration cancelled successfully.', { registration });
});

// ─── GET /api/registrations/my-events ─────────────────────────────────────────

/**
 * getMyEvents — Get all events the authenticated user has registered for.
 *
 * Business logic:
 *
 *   Filtering by status:
 *     Default shows only 'confirmed' registrations.
 *     ?status=cancelled → shows cancelled history.
 *     ?status=all       → shows everything.
 *     This lets the frontend show both "Upcoming" and "Past/Cancelled" tabs.
 *
 *   Sorting:
 *     Sorted by event.date ascending → nearest upcoming event first.
 *     This matches how a user would mentally order their schedule.
 *
 *   What gets populated:
 *     The full event document is nested so the frontend can render
 *     event cards directly without a second API call.
 *
 *   Pagination:
 *     A user could have dozens of registrations over time.
 *     Pagination prevents sending all of them at once.
 */
export const getMyEvents = catchAsync(async (req, res) => {
  const userId = req.user._id;
  const {
    status = 'confirmed',
    page   = 1,
    limit  = 10,
  } = req.query;

  // ── Build filter ───────────────────────────────────────────────────────────
  const filter = { user: userId };

  if (status !== 'all') {
    filter.status = status; // 'confirmed' | 'cancelled' | 'waitlisted'
  }

  // ── Pagination ─────────────────────────────────────────────────────────────
  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
  const skip     = (pageNum - 1) * limitNum;

  // ── Execute query ──────────────────────────────────────────────────────────
  const [registrations, total] = await Promise.all([
    Registration.find(filter)
      .sort({ registeredAt: -1 })               // most recently registered first
      .skip(skip)
      .limit(limitNum)
      .populate({
        path:   'event',
        select: 'title description date location capacity image status',
        // Populate registrationCount virtual so "X seats left" can be shown
        populate: { path: 'registrationCount' },
      }),
    Registration.countDocuments(filter),
  ]);

  sendSuccess(res, 200, 'Your registered events fetched successfully.', registrations, {
    total,
    page:       pageNum,
    limit:      limitNum,
    totalPages: Math.ceil(total / limitNum),
    hasNext:    pageNum < Math.ceil(total / limitNum),
    hasPrev:    pageNum > 1,
  });
});

// ─── GET /api/registrations/:eventId/attendees ───────────────────────────────

/**
 * getEventAttendees — Get all registrations for a specific event (admin only).
 *
 * Business logic:
 *
 *   Ownership check:
 *     Only the admin who created the event can view its attendees.
 *     This prevents one admin from seeing another admin's event data.
 *
 *   What gets returned:
 *     Full user info (name, email) + registration metadata (status, date, notes).
 *     Sensitive fields (password) are never selected.
 *
 *   Status filter:
 *     Default shows all statuses so the admin sees the complete picture:
 *     confirmed + cancelled + waitlisted.
 *     ?status=confirmed → only confirmed attendees (useful for check-in lists).
 *
 *   Stats summary:
 *     Returns a summary object with counts per status + capacity utilisation.
 *     Useful for the admin dashboard without a separate aggregation call.
 */
export const getEventAttendees = catchAsync(async (req, res, next) => {
  const { eventId } = req.params;
  const { status, page = 1, limit = 50 } = req.query;

  // ── Find and validate the event ────────────────────────────────────────────
  const event = await Event.findById(eventId).select('title capacity createdBy');

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  // ── Ownership check ────────────────────────────────────────────────────────
  if (event.createdBy.toString() !== req.user._id.toString()) {
    return next(
      new AppError('You are not authorised to view attendees for this event.', 403)
    );
  }

  // ── Build filter ───────────────────────────────────────────────────────────
  const filter = { event: eventId };
  if (status) filter.status = status;

  // ── Pagination ─────────────────────────────────────────────────────────────
  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip     = (pageNum - 1) * limitNum;

  // ── Execute query + stats aggregation in parallel ──────────────────────────
  const [registrations, total, stats] = await Promise.all([
    Registration.find(filter)
      .sort({ registeredAt: 1 })                 // oldest registration first (FIFO)
      .skip(skip)
      .limit(limitNum)
      .populate('user', 'name email createdAt'),  // never includes password (select:false)
    Registration.countDocuments(filter),

    // Aggregate counts per status for the summary panel
    Registration.aggregate([
      { $match: { event: event._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  // Reshape stats array into a readable object
  const statsSummary = stats.reduce((acc, s) => {
    acc[s._id] = s.count;
    return acc;
  }, { confirmed: 0, cancelled: 0, waitlisted: 0 });

  const confirmedCount = statsSummary.confirmed;

  sendSuccess(res, 200, 'Event attendees fetched successfully.', registrations, {
    total,
    page:              pageNum,
    limit:             limitNum,
    totalPages:        Math.ceil(total / limitNum),
    event: {
      title:            event.title,
      capacity:         event.capacity,
      confirmed:        confirmedCount,
      seatsRemaining:   Math.max(0, event.capacity - confirmedCount),
      utilisationRate:  `${Math.round((confirmedCount / event.capacity) * 100)}%`,
      ...statsSummary,
    },
  });
});
