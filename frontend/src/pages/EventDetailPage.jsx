/**
 * pages/EventDetailPage.jsx — Full Event Detail + Registration
 *
 * Sections:
 *   1. Cover image / gradient hero with title, badges, organiser
 *   2. Details sidebar — date, time, location, capacity bar
 *   3. Description body
 *   4. Registration CTA button with all edge cases:
 *        - Not logged in   → "Login to Register" link
 *        - Already registered → "Cancel Registration" button
 *        - Event full       → "Sold Out" badge
 *        - Event past       → "Event has ended"
 *        - Open             → "Register Now" button
 */

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

import { getEventById } from '../services/event.service.js';
import {
  registerForEvent,
  cancelRegistration,
  getMyEvents,
} from '../services/registration.service.js';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import Badge from '../components/ui/Badge.jsx';
import LoadingButton from '../components/ui/LoadingButton.jsx';
import {
  formatDate,
  formatTime,
  isEventPast,
  getDaysUntil,
  getSeatsColor,
  generateGradient,
} from '../utils/formatters.js';

// ── Info Row ─────────────────────────────────────────────────────────────────
const InfoRow = ({ icon, label, value }) => (
  <div className="flex items-start gap-3 py-3 border-b border-slate-700/40 last:border-0">
    <span className="text-lg mt-0.5">{icon}</span>
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-wider font-medium">{label}</p>
      <p className="text-sm text-white mt-0.5">{value}</p>
    </div>
  </div>
);

// ── Component ─────────────────────────────────────────────────────────────────
const EventDetailPage = () => {
  const { id }      = useParams();
  const { isAuth }  = useAuth();
  const navigate    = useNavigate();

  const [event,        setEvent]        = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // ── Fetch event ────────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const data = await getEventById(id);
        setEvent(data);
      } catch (err) {
        if (err.response?.status === 404) {
          navigate('/events', { replace: true });
          toast.error('Event not found.');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id, navigate]);

  // ── Check if user is already registered ───────────────────────────────────
  useEffect(() => {
    if (!isAuth || !id) return;
    const checkRegistration = async () => {
      try {
        const data = await getMyEvents({ status: 'confirmed', limit: 100 });
        const registered = (data.data || []).some((r) => r.event?._id === id || r.event === id);
        setIsRegistered(registered);
      } catch { /* silently ignore */ }
    };
    checkRegistration();
  }, [isAuth, id]);

  // ── Register ───────────────────────────────────────────────────────────────
  const handleRegister = async () => {
    setActionLoading(true);
    try {
      const res = await registerForEvent(id);
      setIsRegistered(true);
      // Update local seat count
      setEvent((prev) => ({
        ...prev,
        registrationCount: (prev.registrationCount || 0) + 1,
      }));
      toast.success(`🎉 Registered! ${res.data?.seatsRemaining ?? ''} seats remaining.`);
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed.';
      if (err.response?.status === 409) {
        toast.warning('You are already registered for this event.');
        setIsRegistered(true);
      } else {
        toast.error(msg);
      }
    } finally {
      setActionLoading(false);
    }
  };

  // ── Cancel ─────────────────────────────────────────────────────────────────
  const handleCancel = async () => {
    if (!window.confirm('Cancel your registration? Your seat will be released.')) return;
    setActionLoading(true);
    try {
      await cancelRegistration(id);
      setIsRegistered(false);
      setEvent((prev) => ({
        ...prev,
        registrationCount: Math.max(0, (prev.registrationCount || 1) - 1),
      }));
      toast.success('Registration cancelled. Your seat has been released.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Loading / 404 ──────────────────────────────────────────────────────────
  if (loading) return <Spinner size="lg" className="py-32" />;
  if (!event)  return null;

  const {
    title, description, location, date, capacity,
    image, status, createdBy,
    registrationCount = 0,
  } = event;

  const past      = isEventPast(date);
  const isFull    = registrationCount >= capacity;
  const seatsLeft = Math.max(0, capacity - registrationCount);
  const fillPct   = Math.min(100, Math.round((registrationCount / capacity) * 100));
  const gradient  = generateGradient(title);

  // ── Register Button Logic ─────────────────────────────────────────────────
  const renderCTA = () => {
    if (!isAuth) {
      return (
        <Link
          to="/login"
          state={{ from: { pathname: `/events/${id}` } }}
          className="block w-full text-center py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-violet-500/25 transition-all duration-200 hover:scale-[1.01]"
        >
          Login to Register →
        </Link>
      );
    }
    if (past) {
      return (
        <div className="w-full py-3.5 rounded-xl bg-slate-800/60 border border-slate-700/40 text-center text-slate-500 font-medium text-sm">
          This event has ended
        </div>
      );
    }
    if (isRegistered) {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 justify-center text-emerald-400 text-sm font-semibold py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <span>✅</span> You're registered!
          </div>
          <button
            onClick={handleCancel}
            disabled={actionLoading}
            className="w-full py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionLoading ? 'Cancelling…' : 'Cancel Registration'}
          </button>
        </div>
      );
    }
    if (isFull) {
      return (
        <div className="w-full py-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-center text-red-400 font-semibold text-sm">
          🔴 Sold Out — No seats available
        </div>
      );
    }
    return (
      <LoadingButton
        onClick={handleRegister}
        isLoading={actionLoading}
        type="button"
      >
        🎟️ Register Now — {seatsLeft} seat{seatsLeft !== 1 ? 's' : ''} left
      </LoadingButton>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">

      {/* ── Hero Banner ─────────────────────────────────────────────────── */}
      <div className="relative h-64 sm:h-80 rounded-3xl overflow-hidden">
        {image ? (
          <img src={image} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient}`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

        {/* Badges overlay */}
        <div className="absolute top-4 left-4 flex gap-2 flex-wrap">
          <Badge
            label={past ? 'Past' : isFull ? 'Sold Out' : 'Open'}
            variant={past ? 'completed' : isFull ? 'full' : 'published'}
          />
          {!past && (
            <span className="text-xs font-semibold bg-black/50 text-white backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/10">
              {getDaysUntil(date)}
            </span>
          )}
        </div>

        {/* Title overlay */}
        <div className="absolute bottom-6 left-6 right-6">
          <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight drop-shadow-lg">
            {title}
          </h1>
          {createdBy && (
            <p className="text-slate-300 text-sm mt-1">
              Organised by <span className="font-medium text-white">{createdBy.name}</span>
            </p>
          )}
        </div>
      </div>

      {/* ── Main Content ─────────────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-3 gap-8">

        {/* Description */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white mb-4">About this event</h2>
            <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
              {description}
            </p>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">

          {/* Details card */}
          <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-2">Event Details</h3>

            <InfoRow icon="📅" label="Date" value={formatDate(date)} />
            <InfoRow icon="⏰" label="Time" value={formatTime(date)} />
            <InfoRow icon="📍" label="Location" value={location} />
            <InfoRow icon="👥" label="Capacity" value={`${capacity} total seats`} />

            {/* Capacity bar */}
            <div className="mt-4 pt-4 border-t border-slate-700/40 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">{registrationCount} registered</span>
                <span className={`font-semibold ${getSeatsColor(registrationCount, capacity)}`}>
                  {isFull ? '🔴 Full' : `${seatsLeft} seat${seatsLeft !== 1 ? 's' : ''} left`}
                </span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    fillPct >= 100 ? 'bg-red-500'
                    : fillPct >= 80  ? 'bg-orange-500'
                    : fillPct >= 50  ? 'bg-yellow-500'
                    : 'bg-violet-500'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 text-right">{fillPct}% full</p>
            </div>
          </div>

          {/* CTA card */}
          <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-5">
            {renderCTA()}
          </div>

          {/* Back link */}
          <Link
            to="/events"
            className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            ← Back to all events
          </Link>
        </aside>
      </div>
    </div>
  );
};

export default EventDetailPage;
