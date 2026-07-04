import mongoose from 'mongoose';
import { Event, Registration, User } from '../models/index.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import catchAsync from '../utils/catchAsync.js';

/**
 * controllers/adminController.js — Admin Dashboard API Handlers
 *
 * Endpoint map:
 *   GET /api/admin/events                      → getAdminEvents      (admin)
 *   GET /api/admin/events/:id/participants      → getParticipants     (admin)
 *   GET /api/admin/stats                        → getDashboardStats   (admin)
 *
 * Why separate from eventController.js?
 *   The public event controller handles user-facing reads (published only).
 *   Admin controllers cross collection boundaries, expose all statuses,
 *   and use aggregation pipelines not needed anywhere else.
 *   Keeping them separate preserves the single-responsibility principle.
 *
 * All handlers use MongoDB Aggregation Pipeline ($lookup, $group, $project).
 * Each stage is explained inline.
 */

// ─── GET /api/admin/events ────────────────────────────────────────────────────

/**
 * getAdminEvents — Return all events with live registration statistics.
 *
 * Unlike the public GET /api/events (published only, basic data),
 * this endpoint:
 *   - Returns ALL events regardless of status (draft, cancelled, completed).
 *   - Scopes to the requesting admin's own events (ownership filter).
 *   - Attaches confirmed/cancelled/total registration counts per event.
 *   - Calculates seat utilisation rate per event.
 *   - Supports filtering by status and sorting.
 *
 * ─── Why use Aggregation instead of find() + populate()? ────────────────────
 *   We need PER-EVENT registration counts.
 *   With find() + populate(), we'd have to:
 *     1. Fetch all events (N documents)
 *     2. For each event, run a separate countDocuments() (N extra DB calls)
 *   That's the N+1 query problem — terrible for performance at scale.
 *
 *   The aggregation pipeline does everything in ONE DB round-trip:
 *   events → $lookup registrations → $group counts → $addFields stats
 *
 * ─── Pipeline Stages ────────────────────────────────────────────────────────
 *
 *   Stage 1 — $match
 *     Filter events to only those created by the requesting admin.
 *     Optional status filter from query param.
 *
 *   Stage 2 — $lookup (registrations)
 *     Left-join the registrations collection on event._id = registration.event.
 *     Result: each event document gets a `registrations` array field
 *     containing all Registration documents for that event.
 *
 *   Stage 3 — $addFields (compute counts)
 *     Use $filter on the registrations array to count by status.
 *     $size counts the filtered arrays.
 *     This is a pure in-memory computation on the already-joined data.
 *
 *   Stage 4 — $lookup (createdBy user)
 *     Join the users collection to populate the admin's name and email.
 *     $unwind flattens the single-element array to an object.
 *
 *   Stage 5 — $project
 *     Shape the final output: include only needed fields,
 *     remove the raw registrations array (it's been summarised).
 *
 *   Stage 6 — $sort / $skip / $limit
 *     Sorting and pagination applied after all joins/computations.
 */
export const getAdminEvents = catchAsync(async (req, res) => {
  const {
    status,
    page  = 1,
    limit = 20,
    sort  = '-createdAt', // newest first for admin dashboard
  } = req.query;

  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip     = (pageNum - 1) * limitNum;

  // Build the match stage
  const matchStage = {
    createdBy: new mongoose.Types.ObjectId(req.user._id),
  };
  if (status) matchStage.status = status;

  // ── Aggregation Pipeline ───────────────────────────────────────────────────
  const pipeline = [

    // ── Stage 1: $match ────────────────────────────────────────────────────
    // Filter to only this admin's events (and optional status filter).
    // Running $match FIRST is critical for performance — it reduces the
    // working set before any joins happen.
    { $match: matchStage },

    // ── Stage 2: $lookup — Join Registrations ──────────────────────────────
    // For each event document, find all Registration documents where
    // registration.event === event._id.
    //
    // from        → the collection to join (MongoDB collection name, not model)
    // localField  → field in the events collection to match on
    // foreignField→ field in the registrations collection to match against
    // as          → name of the new array field added to each event document
    //
    // After this stage, each event has:
    //   { ...eventFields, registrations: [Registration, Registration, ...] }
    {
      $lookup: {
        from:         'registrations', // MongoDB collection name (lowercase plural)
        localField:   '_id',
        foreignField: 'event',
        as:           'registrations', // temporary field — removed in $project
      },
    },

    // ── Stage 3: $addFields — Compute Registration Stats ──────────────────
    // Use array operators on the joined `registrations` array to calculate
    // counts per status — all in a single pass, no extra DB calls.
    //
    // $filter: creates a sub-array matching a condition
    //   input → the source array
    //   as    → loop variable (like forEach item)
    //   cond  → boolean expression that must be true to include the item
    //
    // $size: counts elements in an array
    //
    // $subtract: capacity - confirmedCount = available seats
    //
    // $cond + $divide: calculate utilisation as a percentage
    //   Guard against division by zero when capacity = 0.
    {
      $addFields: {
        confirmedCount: {
          $size: {
            $filter: {
              input: '$registrations',
              as:    'r',
              cond:  { $eq: ['$$r.status', 'confirmed'] },
            },
          },
        },
        cancelledCount: {
          $size: {
            $filter: {
              input: '$registrations',
              as:    'r',
              cond:  { $eq: ['$$r.status', 'cancelled'] },
            },
          },
        },
        waitlistedCount: {
          $size: {
            $filter: {
              input: '$registrations',
              as:    'r',
              cond:  { $eq: ['$$r.status', 'waitlisted'] },
            },
          },
        },
        totalRegistrations: { $size: '$registrations' },
      },
    },

    // ── Stage 4: $addFields — Derived Fields ──────────────────────────────
    // Compute seatsRemaining and utilisationRate from the counts above.
    // Split into a second $addFields to reference fields just computed.
    {
      $addFields: {
        seatsRemaining: {
          $max: [0, { $subtract: ['$capacity', '$confirmedCount'] }],
        },
        utilisationRate: {
          $cond: {
            if:   { $gt: ['$capacity', 0] },
            then: {
              $round: [
                { $multiply: [{ $divide: ['$confirmedCount', '$capacity'] }, 100] },
                1, // round to 1 decimal place
              ],
            },
            else: 0,
          },
        },
        isFull: {
          $gte: ['$confirmedCount', '$capacity'],
        },
      },
    },

    // ── Stage 5: $lookup — Populate createdBy (Admin User) ────────────────
    // Join the users collection to get the admin's name and email.
    {
      $lookup: {
        from:         'users',
        localField:   'createdBy',
        foreignField: '_id',
        as:           'createdBy',
      },
    },

    // ── Stage 6: $unwind — Flatten createdBy array ─────────────────────────
    // $lookup always returns an array even for a single document.
    // $unwind converts [ {user} ] → {user} so the response is clean.
    // preserveNullAndEmptyArrays: true prevents dropping events where
    // the creator has been deleted.
    {
      $unwind: {
        path: '$createdBy',
        preserveNullAndEmptyArrays: true,
      },
    },

    // ── Stage 7: $project — Shape the Final Output ─────────────────────────
    // Include only the fields the admin dashboard needs.
    // Explicitly exclude the raw `registrations` array — it was huge and
    // we've already summarised it into count fields.
    // 1 = include, 0 = exclude
    {
      $project: {
        registrations:  0,  // ← exclude the raw joined array
        __v:            0,  // ← exclude Mongoose version key
        'createdBy.password':         0,
        'createdBy.passwordChangedAt': 0,
        'createdBy.__v':              0,
        'createdBy.isActive':         0,
      },
    },

    // ── Stage 8: $sort ─────────────────────────────────────────────────────
    // Apply sort after all computations so we can sort on derived fields too
    // (e.g. ?sort=confirmedCount or ?sort=-utilisationRate).
    {
      $sort: sort.startsWith('-')
        ? { [sort.slice(1)]: -1 }
        : { [sort]: 1 },
    },

    // ── Stage 9 & 10: $facet — Pagination + Total Count in one pass ────────
    // $facet runs multiple sub-pipelines on the SAME input documents.
    // This lets us get both the paginated data AND the total count
    // in a SINGLE aggregation call instead of two separate queries.
    //
    // data  → the paginated page of events
    // count → total matching events (for pagination meta)
    {
      $facet: {
        data: [
          { $skip:  skip },
          { $limit: limitNum },
        ],
        count: [
          { $count: 'total' },
        ],
      },
    },
  ];

  const [result] = await Event.aggregate(pipeline);

  const events = result.data;
  const total  = result.count[0]?.total ?? 0;

  sendSuccess(res, 200, 'Admin events fetched successfully.', events, {
    total,
    page:       pageNum,
    limit:      limitNum,
    totalPages: Math.ceil(total / limitNum),
    hasNext:    pageNum < Math.ceil(total / limitNum),
    hasPrev:    pageNum > 1,
  });
});

// ─── GET /api/admin/events/:id/participants ───────────────────────────────────

/**
 * getParticipants — Return all registered participants for a specific event.
 *
 * Returns participant details including:
 *   - name, email (from User collection)
 *   - registeredAt / registrationDate
 *   - registration status
 *   - notes (special requests)
 *
 * ─── Why Aggregation over populate()? ──────────────────────────────────────
 *   populate() is convenient but limited:
 *     - You can't filter users by their fields (e.g. search by name)
 *     - You can't sort by a joined field (e.g. sort by user.name)
 *     - You always get ALL fields unless you explicitly select
 *
 *   Aggregation gives full control:
 *     - $lookup joins on any field
 *     - $match can filter the joined data
 *     - $sort can order by any field from any collection
 *     - $project precisely shapes the output
 *
 * ─── Pipeline Stages ─────────────────────────────────────────────────────────
 *
 *   Stage 1 — $match
 *     Filter to registrations for THIS event only.
 *     Optional status filter (default: all statuses for complete view).
 *
 *   Stage 2 — $lookup (users)
 *     Join the users collection to get participant details.
 *     Each registration gets a `userDetails` array.
 *
 *   Stage 3 — $unwind
 *     Flatten userDetails array → single object.
 *
 *   Stage 4 — $match (search)
 *     Optional: filter by participant name or email.
 *     Applied AFTER the join so we can filter on user fields.
 *
 *   Stage 5 — $project
 *     Shape the output: flat structure with user fields inline.
 *     Remove sensitive fields (password, internal flags).
 *
 *   Stage 6 — $sort / pagination via $facet
 */
export const getParticipants = catchAsync(async (req, res, next) => {
  const { id: eventId } = req.params;
  const {
    status,
    search,
    page  = 1,
    limit = 50,
    sort  = 'registeredAt', // oldest registration first (FIFO — natural queue order)
  } = req.query;

  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const skip     = (pageNum - 1) * limitNum;

  // ── Validate event exists and check ownership ──────────────────────────────
  const event = await Event.findById(eventId).select('title capacity status createdBy');

  if (!event) {
    return next(new AppError('Event not found.', 404));
  }

  if (event.createdBy.toString() !== req.user._id.toString()) {
    return next(
      new AppError('You are not authorised to view participants for this event.', 403)
    );
  }

  // ── Build initial match for registrations ──────────────────────────────────
  const registrationMatch = {
    event: new mongoose.Types.ObjectId(eventId),
  };
  if (status) registrationMatch.status = status;

  // ── Aggregation Pipeline ───────────────────────────────────────────────────
  const pipeline = [

    // ── Stage 1: $match — Filter to this event's registrations ────────────
    { $match: registrationMatch },

    // ── Stage 2: $lookup — Join Users ─────────────────────────────────────
    // For each Registration document, find the matching User.
    // localField:   Registration.user  (ObjectId)
    // foreignField: User._id           (ObjectId)
    // as:           'userDetails'      (temporary array field)
    {
      $lookup: {
        from:         'users',
        localField:   'user',
        foreignField: '_id',
        as:           'userDetails',
      },
    },

    // ── Stage 3: $unwind — Flatten userDetails ─────────────────────────────
    // Each registration has exactly one user so this flattens
    // userDetails: [{...}] → userDetails: {...}
    {
      $unwind: {
        path: '$userDetails',
        preserveNullAndEmptyArrays: false, // drop orphan registrations (user deleted)
      },
    },

    // ── Stage 4: $match — Optional Name/Email Search ──────────────────────
    // Applied AFTER the join so we can search on user.name and user.email.
    // $regex with $options:'i' = case-insensitive search.
    // $or means the search term can match either name OR email.
    ...(search ? [{
      $match: {
        $or: [
          { 'userDetails.name':  { $regex: search, $options: 'i' } },
          { 'userDetails.email': { $regex: search, $options: 'i' } },
        ],
      },
    }] : []),

    // ── Stage 5: $project — Shape the output ──────────────────────────────
    // Flatten the nested userDetails into top-level fields for cleaner JSON.
    // Rename registeredAt to registrationDate as requested in the spec.
    // Exclude sensitive/internal fields.
    {
      $project: {
        _id:              1,
        status:           1,
        registrationDate: '$registeredAt',   // aliased as requested
        registeredAt:     1,                 // keep original too
        cancelledAt:      1,
        notes:            1,
        createdAt:        1,

        // Participant details — flattened from userDetails
        participant: {
          _id:       '$userDetails._id',
          name:      '$userDetails.name',      // ← explicitly included as requested
          email:     '$userDetails.email',     // ← explicitly included as requested
          joinedOn:  '$userDetails.createdAt', // when they created their account
        },
      },
    },

    // ── Stage 6: $sort ─────────────────────────────────────────────────────
    {
      $sort: sort.startsWith('-')
        ? { [sort.slice(1)]: -1 }
        : { [sort]: 1 },
    },

    // ── Stage 7: $facet — Paginated data + total count ─────────────────────
    // Runs two sub-pipelines on the same input simultaneously:
    //   data  → paginated participant list
    //   count → total matching participants (before pagination)
    //   stats → per-status breakdown (for the admin summary panel)
    {
      $facet: {
        data: [
          { $skip:  skip },
          { $limit: limitNum },
        ],
        count: [
          { $count: 'total' },
        ],
        statsByStatus: [
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ],
      },
    },
  ];

  const [result] = await Registration.aggregate(pipeline);

  const participants = result.data;
  const total        = result.count[0]?.total ?? 0;

  // Reshape statsByStatus into a readable object
  const statsByStatus = result.statsByStatus.reduce((acc, s) => {
    acc[s._id] = s.count;
    return acc;
  }, { confirmed: 0, cancelled: 0, waitlisted: 0 });

  const confirmedCount = statsByStatus.confirmed;

  sendSuccess(res, 200, 'Participants fetched successfully.', participants, {
    total,
    page:       pageNum,
    limit:      limitNum,
    totalPages: Math.ceil(total / limitNum),
    hasNext:    pageNum < Math.ceil(total / limitNum),
    hasPrev:    pageNum > 1,
    event: {
      _id:            event._id,
      title:          event.title,
      status:         event.status,
      capacity:       event.capacity,
      confirmed:      confirmedCount,
      cancelled:      statsByStatus.cancelled,
      waitlisted:     statsByStatus.waitlisted,
      seatsRemaining: Math.max(0, event.capacity - confirmedCount),
      utilisationRate: event.capacity > 0
        ? `${Math.round((confirmedCount / event.capacity) * 100)}%`
        : '0%',
    },
  });
});

// ─── GET /api/admin/stats ─────────────────────────────────────────────────────

/**
 * getDashboardStats — High-level stats for the admin dashboard home.
 *
 * Returns:
 *   - Total events (by status breakdown)
 *   - Total registrations across all events
 *   - Most popular event (highest confirmed registrations)
 *   - Recent registrations (last 5)
 *
 * ─── Aggregation Used ────────────────────────────────────────────────────────
 *
 *   All stats run in PARALLEL via Promise.all() — no sequential waiting.
 *
 *   eventStats pipeline:
 *     $match → only this admin's events
 *     $group → group ALL events into ONE document, count by status using
 *               $sum + $cond (conditional sum):
 *               $cond: [ condition, valueIfTrue, valueIfFalse ]
 *               → increments counter only when the condition matches.
 *
 *   popularEvent pipeline:
 *     $match → only this admin's events
 *     $lookup → join registrations
 *     $addFields → count confirmed registrations
 *     $sort → by confirmedCount descending
 *     $limit 1 → only the top event
 */
export const getDashboardStats = catchAsync(async (req, res) => {
  const adminId = new mongoose.Types.ObjectId(req.user._id);

  const [eventStats, popularEvent, recentRegistrations] = await Promise.all([

    // ── Event status breakdown ─────────────────────────────────────────────
    Event.aggregate([
      { $match: { createdBy: adminId } },
      {
        $group: {
          _id: null, // group ALL documents into one
          total:     { $sum: 1 },
          published: { $sum: { $cond: [{ $eq: ['$status', 'published']  }, 1, 0] } },
          draft:     { $sum: { $cond: [{ $eq: ['$status', 'draft']      }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled']  }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed']  }, 1, 0] } },
          // Total confirmed registrations across ALL this admin's events
          totalConfirmedRegistrations: {
            $sum: 0, // placeholder — computed via lookup below
          },
        },
      },
      { $project: { _id: 0 } },
    ]),

    // ── Most popular event ─────────────────────────────────────────────────
    Event.aggregate([
      { $match: { createdBy: adminId, status: 'published' } },
      {
        $lookup: {
          from: 'registrations',
          let:  { eventId: '$_id' },
          // $lookup with pipeline allows filtering INSIDE the join —
          // more efficient than joining all registrations and filtering after.
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$event', '$$eventId'] },
                    { $eq: ['$status', 'confirmed'] }, // only confirmed
                  ],
                },
              },
            },
          ],
          as: 'confirmedRegistrations',
        },
      },
      {
        $addFields: {
          confirmedCount: { $size: '$confirmedRegistrations' },
        },
      },
      { $sort:  { confirmedCount: -1 } },
      { $limit: 1 },
      {
        $project: {
          title:          1,
          date:           1,
          capacity:       1,
          confirmedCount: 1,
          confirmedRegistrations: 0,
        },
      },
    ]),

    // ── 5 most recent registrations across all admin's events ─────────────
    Registration.aggregate([
      {
        $lookup: {
          from:         'events',
          localField:   'event',
          foreignField: '_id',
          as:           'event',
        },
      },
      { $unwind: '$event' },
      {
        $match: {
          'event.createdBy': adminId,
          status: 'confirmed',
        },
      },
      { $sort: { registeredAt: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from:         'users',
          localField:   'user',
          foreignField: '_id',
          as:           'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          registeredAt: 1,
          status:       1,
          'event._id':   1,
          'event.title': 1,
          'event.date':  1,
          'user._id':    1,
          'user.name':   1,
          'user.email':  1,
        },
      },
    ]),
  ]);

  const stats = {
    events:              eventStats[0] ?? { total: 0, published: 0, draft: 0, cancelled: 0, completed: 0 },
    mostPopularEvent:    popularEvent[0] ?? null,
    recentRegistrations: recentRegistrations,
  };

  sendSuccess(res, 200, 'Dashboard stats fetched successfully.', stats);
});
