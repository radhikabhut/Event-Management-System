/**
 * utils/formatters.js — Date, Number, and String Helpers
 */

/**
 * formatDate — Human-readable event date.
 * e.g. "Saturday, 15 March 2025"
 */
export const formatDate = (dateString) => {
  if (!dateString) return 'TBD';
  return new Date(dateString).toLocaleDateString('en-US', {
    weekday: 'long',
    year:    'numeric',
    month:   'long',
    day:     'numeric',
  });
};

/**
 * formatDateShort — Compact card date.
 * e.g. "15 Mar 2025"
 */
export const formatDateShort = (dateString) => {
  if (!dateString) return 'TBD';
  return new Date(dateString).toLocaleDateString('en-US', {
    year:  'numeric',
    month: 'short',
    day:   'numeric',
  });
};

/**
 * formatTime — e.g. "10:30 AM"
 */
export const formatTime = (dateString) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleTimeString('en-US', {
    hour:   '2-digit',
    minute: '2-digit',
  });
};

/**
 * isEventPast — True if the event date has already passed.
 */
export const isEventPast = (dateString) => {
  return new Date(dateString) < new Date();
};

/**
 * getDaysUntil — e.g. "in 5 days", "tomorrow", "today", "2 days ago"
 */
export const getDaysUntil = (dateString) => {
  const now   = new Date();
  const event = new Date(dateString);
  const diff  = Math.ceil((event - now) / (1000 * 60 * 60 * 24));

  if (diff < 0)  return `${Math.abs(diff)} day${Math.abs(diff) !== 1 ? 's' : ''} ago`;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return `In ${diff} days`;
};

/**
 * getSeatsColor — Color class based on availability.
 */
export const getSeatsColor = (confirmed, capacity) => {
  if (!capacity) return 'text-slate-400';
  const pct = confirmed / capacity;
  if (pct >= 1)    return 'text-red-400';
  if (pct >= 0.8)  return 'text-orange-400';
  if (pct >= 0.5)  return 'text-yellow-400';
  return 'text-emerald-400';
};

/**
 * truncate — Limit a string to N characters.
 */
export const truncate = (str = '', n = 120) =>
  str.length > n ? `${str.slice(0, n).trim()}…` : str;

/**
 * generateGradient — Deterministic gradient from event title
 * so cards without images still look distinct.
 */
const GRADIENTS = [
  'from-violet-600 to-indigo-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-emerald-500 to-teal-600',
  'from-sky-500 to-blue-600',
  'from-fuchsia-500 to-purple-600',
];

export const generateGradient = (str = '') => {
  const index = str.charCodeAt(0) % GRADIENTS.length;
  return GRADIENTS[index];
};
