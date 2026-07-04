import Joi from 'joi';
import { validate } from './auth.validator.js';

/**
 * validators/event.validator.js — Joi Schemas for Event Endpoints
 *
 * Two schemas:
 *   createEventSchema → used on POST /api/events  (all fields required)
 *   updateEventSchema → used on PUT  /api/events/:id (all fields optional)
 *
 * The same validate() middleware factory from auth.validator.js is reused.
 */

// ─── Reusable Field Rules ─────────────────────────────────────────────────────

const titleRule = Joi.string()
  .trim()
  .min(3)
  .max(120)
  .messages({
    'string.min':  'Title must be at least 3 characters',
    'string.max':  'Title cannot exceed 120 characters',
    'any.required':'Title is required',
  });

const descriptionRule = Joi.string()
  .trim()
  .min(10)
  .max(5000)
  .messages({
    'string.min':  'Description must be at least 10 characters',
    'string.max':  'Description cannot exceed 5000 characters',
    'any.required':'Description is required',
  });

const locationRule = Joi.string()
  .trim()
  .min(2)
  .max(200)
  .messages({
    'string.min':  'Location must be at least 2 characters',
    'string.max':  'Location cannot exceed 200 characters',
    'any.required':'Location is required',
  });

/**
 * dateRule — Date must be a valid ISO string and strictly in the future.
 *
 * Why Joi.date().greater('now')?
 *   Joi natively parses ISO strings to Date objects and compares them
 *   to the current moment. No manual new Date() comparison needed.
 *   'now' is evaluated at request time, not schema definition time.
 */
const dateRule = Joi.date()
  .iso()
  .greater('now')
  .messages({
    'date.base':    'Date must be a valid date',
    'date.format':  'Date must be in ISO 8601 format (e.g. 2025-12-31T10:00:00Z)',
    'date.greater': 'Event date must be in the future',
    'any.required': 'Date is required',
  });

/**
 * capacityRule — Must be a positive integer.
 *
 * integer() — rejects floats like 10.5
 * min(1)    — rejects zero or negative values
 */
const capacityRule = Joi.number()
  .integer()
  .min(1)
  .max(100000)
  .messages({
    'number.base':    'Capacity must be a number',
    'number.integer': 'Capacity must be a whole number',
    'number.min':     'Capacity must be at least 1',
    'number.max':     'Capacity cannot exceed 100,000',
    'any.required':   'Capacity is required',
  });

const imageRule = Joi.string()
  .uri({ scheme: ['http', 'https'] })
  .allow('', null)
  .optional()
  .messages({
    'string.uri': 'Image must be a valid URL (http or https)',
  });

const statusRule = Joi.string()
  .valid('draft', 'published', 'cancelled', 'completed')
  .messages({
    'any.only': 'Status must be one of: draft, published, cancelled, completed',
  });

// ─── Schemas ──────────────────────────────────────────────────────────────────

/**
 * createEventSchema — POST /api/events
 *
 * All core fields are required.
 * image and status are optional (schema/DB defaults apply).
 * createdBy is NOT in the schema — it is set in the controller
 * from req.user._id, not from the request body (security).
 */
export const createEventSchema = Joi.object({
  title:       titleRule.required(),
  description: descriptionRule.required(),
  location:    locationRule.required(),
  date:        dateRule.required(),
  capacity:    capacityRule.required(),
  image:       imageRule,
  status:      statusRule,
});

/**
 * updateEventSchema — PUT /api/events/:id
 *
 * All fields are optional so admins can do partial updates.
 * At least one field must be present (via .min(1)) to prevent empty PUTs.
 *
 * Why .min(1)?
 *   An empty PUT body would technically be valid with all optional fields.
 *   .min(1) forces at least one key to be provided — prevents no-op requests.
 */
export const updateEventSchema = Joi.object({
  title:       titleRule,
  description: descriptionRule,
  location:    locationRule,
  date:        dateRule,
  capacity:    capacityRule,
  image:       imageRule,
  status:      statusRule,
}).min(1).messages({
  'object.min': 'At least one field must be provided to update',
});

// ─── Re-export validate factory for use in route files ────────────────────────
export { validate };
