/**
 * models/index.js
 * Central barrel export for all Mongoose models.
 * Import from here to keep controller imports clean:
 *   import { User, Event, Registration } from '../models/index.js';
 */

export { default as User }         from './User.js';
export { default as Event }        from './Event.js';
export { default as Registration } from './Registration.js';
