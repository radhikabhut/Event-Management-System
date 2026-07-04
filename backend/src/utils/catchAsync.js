/**
 * utils/catchAsync.js — Async Controller Wrapper
 *
 * Why this utility exists:
 *   Every async Express controller needs a try/catch block to forward
 *   errors to errorHandler via next(err). Without this, an unhandled
 *   promise rejection in a controller crashes the process silently.
 *
 *   catchAsync wraps any async function so that if it throws or rejects,
 *   the error is automatically forwarded to next() — eliminating
 *   boilerplate try/catch from every single controller.
 *
 * Usage in controllers:
 *   export const getEvents = catchAsync(async (req, res, next) => {
 *     const events = await Event.find();
 *     res.status(200).json({ success: true, data: events });
 *   });
 *
 * @param {Function} fn - An async Express route handler.
 * @returns {Function}  - A wrapped handler that forwards errors to next().
 */
const catchAsync = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default catchAsync;
