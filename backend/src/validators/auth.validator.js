import Joi from 'joi';

/**
 * validators/auth.validator.js — Joi Schemas for Auth Endpoints
 *
 * Why Joi over express-validator?
 *   Joi allows defining schemas as plain objects and reusing sub-schemas
 *   (e.g. the password rule is defined once and reused in register/login).
 *   The validate() middleware below applies these schemas generically.
 *
 * Why validate at this layer?
 *   Validation belongs BEFORE the controller runs.
 *   - Stops obviously bad input early (no DB roundtrip needed).
 *   - Keeps controllers clean — they can assume req.body is already valid.
 *   - Returns detailed, field-level error messages to the client.
 */

// ─── Reusable Field Rules ─────────────────────────────────────────────────────

const nameRule = Joi.string()
  .trim()
  .min(2)
  .max(60)
  .required()
  .messages({
    'string.min':  'Name must be at least 2 characters',
    'string.max':  'Name cannot exceed 60 characters',
    'any.required':'Name is required',
  });

const emailRule = Joi.string()
  .email({ tlds: { allow: false } }) // don't check TLD validity
  .lowercase()
  .required()
  .messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required',
  });

const passwordRule = Joi.string()
  .min(6)
  .max(72) // bcrypt silently truncates beyond 72 bytes
  .required()
  .messages({
    'string.min':  'Password must be at least 6 characters',
    'string.max':  'Password cannot exceed 72 characters',
    'any.required':'Password is required',
  });

// ─── Schemas ──────────────────────────────────────────────────────────────────

/**
 * registerSchema — Validates POST /api/auth/register body.
 * name, email, and password are all required.
 */
export const registerSchema = Joi.object({
  name:     nameRule,
  email:    emailRule,
  password: passwordRule,
});

/**
 * loginSchema — Validates POST /api/auth/login body.
 * Only email and password — name is not needed to log in.
 */
export const loginSchema = Joi.object({
  email:    emailRule,
  password: passwordRule,
});

// ─── Generic Validate Middleware Factory ──────────────────────────────────────

/**
 * validate — Returns an Express middleware that validates req.body
 * against the provided Joi schema.
 *
 * Why a factory function?
 *   One reusable function that can wrap ANY Joi schema.
 *   Usage: router.post('/register', validate(registerSchema), authController.register)
 *
 * abortEarly: false — collect ALL validation errors, not just the first one.
 * stripUnknown: true — silently remove any extra fields not in the schema,
 *   preventing mass-assignment attacks (e.g. someone sending role:'admin').
 *
 * @param {Joi.Schema} schema - The Joi schema to validate against
 * @returns {Function}        - Express middleware
 */
export const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly:    false,
    stripUnknown:  true, // ← security: strips role, isActive, etc. from body
  });

  if (error) {
    const messages = error.details.map((d) => d.message).join('. ');
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors:  error.details.map((d) => ({
        field:   d.path.join('.'),
        message: d.message,
      })),
    });
  }

  req.body = value; // replace req.body with the sanitised, validated value
  next();
};
