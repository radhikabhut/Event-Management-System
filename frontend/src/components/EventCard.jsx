/**
 * components/EventCard.jsx — Reusable Event Card
 *
 * Displays a single event in a glassmorphism card with:
 *   - Cover image OR deterministic gradient fallback
 *   - Status badge (full / published)
 *   - Event title, date, location
 *   - Capacity progress bar (seats remaining)
 *   - Hover lift + glow animation
 *   - Clicks to /events/:id
 *
 * Props:
 *   event — full Event document from the API
 */

import { Link } from 'react-router-dom';
import Badge from './ui/Badge.jsx';
import {
  formatDateShort,
  formatTime,
  getDaysUntil,
  isEventPast,
  getSeatsColor,
  truncate,
  generateGradient,
} from '../utils/formatters.js';

const EventCard = ({ event }) => {
  const {
    _id, title, description, location, date,
    capacity, image, status,
    registrationCount = 0,
  } = event;

  const past         = isEventPast(date);
  const isFull       = registrationCount >= capacity;
  const seatsLeft    = Math.max(0, capacity - registrationCount);
  const fillPct      = Math.min(100, Math.round((registrationCount / capacity) * 100));
  const gradient     = generateGradient(title);
  const daysLabel    = getDaysUntil(date);

  return (
    <Link
      to={`/events/${_id}`}
      className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-2xl"
    >
      <article className="
        relative flex flex-col h-full overflow-hidden
        bg-slate-900/60 border border-slate-700/40
        rounded-2xl backdrop-blur-sm
        transition-all duration-300 ease-out
        hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-violet-500/10
        hover:border-slate-600/60
      ">

        {/* ── Cover Image / Gradient Fallback ──────────────────────────── */}
        <div className="relative h-44 overflow-hidden shrink-0">
          {image ? (
            <img
              src={image}
              alt={title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${gradient} opacity-80`} />
          )}

          {/* Dark overlay for text legibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent" />

          {/* Status / Full badge */}
          <div className="absolute top-3 left-3 flex gap-2">
            {isFull && <Badge label="SOLD OUT" variant="full" />}
            {past    && <Badge label="Past"     variant="completed" />}
            {!isFull && !past && status === 'published' && (
              <Badge label="Open" variant="published" />
            )}
          </div>

          {/* Days until badge */}
          {!past && (
            <div className="absolute top-3 right-3">
              <span className="text-xs font-semibold bg-black/50 text-white backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/10">
                {daysLabel}
              </span>
            </div>
          )}
        </div>

        {/* ── Card Body ─────────────────────────────────────────────────── */}
        <div className="flex flex-col flex-1 p-5 gap-3">

          {/* Title */}
          <h3 className="text-base font-bold text-white leading-snug group-hover:text-violet-300 transition-colors line-clamp-2">
            {title}
          </h3>

          {/* Description */}
          <p className="text-slate-400 text-sm leading-relaxed line-clamp-2 flex-1">
            {truncate(description, 100)}
          </p>

          {/* Meta — date + location */}
          <div className="space-y-1.5 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="text-violet-400">📅</span>
              <span>{formatDateShort(date)} · {formatTime(date)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-violet-400">📍</span>
              <span className="truncate">{location}</span>
            </div>
          </div>

          {/* Capacity bar */}
          <div className="mt-auto pt-2 border-t border-slate-700/40 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">
                {registrationCount} / {capacity} registered
              </span>
              <span className={`font-semibold ${getSeatsColor(registrationCount, capacity)}`}>
                {isFull ? 'Full' : `${seatsLeft} left`}
              </span>
            </div>
            {/* Progress bar */}
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  fillPct >= 100 ? 'bg-red-500'
                  : fillPct >= 80  ? 'bg-orange-500'
                  : fillPct >= 50  ? 'bg-yellow-500'
                  : 'bg-violet-500'
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
};

export default EventCard;
