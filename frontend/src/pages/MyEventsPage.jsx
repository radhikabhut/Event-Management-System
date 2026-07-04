/**
 * pages/MyEventsPage.jsx — User's Registered Events
 *
 * Tabs: Confirmed (upcoming) / Cancelled
 * Each card shows: event details + Cancel Registration button
 * Empty state with CTA to browse events
 */

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  getMyEvents,
  cancelRegistration,
} from '../services/registration.service.js';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import Badge from '../components/ui/Badge.jsx';
import {
  formatDateShort,
  formatTime,
  isEventPast,
  getDaysUntil,
  generateGradient,
} from '../utils/formatters.js';

// ── My Event Card ─────────────────────────────────────────────────────────────
const MyEventCard = ({ registration, onCancel }) => {
  const { event, status, registeredAt } = registration;
  if (!event) return null;

  const past     = isEventPast(event.date);
  const gradient = generateGradient(event.title || '');
  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    if (!window.confirm('Cancel this registration? Your seat will be released.')) return;
    setCancelling(true);
    try {
      await cancelRegistration(event._id);
      toast.success('Registration cancelled.');
      onCancel(registration._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <article className="flex flex-col sm:flex-row gap-0 overflow-hidden bg-slate-900/60 border border-slate-700/40 rounded-2xl hover:border-slate-600/60 transition-all duration-200">

      {/* Colour strip / thumbnail */}
      <Link
        to={`/events/${event._id}`}
        className="sm:w-32 h-32 sm:h-auto shrink-0 relative overflow-hidden group"
      >
        {event.image ? (
          <img src={event.image} alt={event.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient} opacity-80`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-slate-900/20" />
      </Link>

      {/* Content */}
      <div className="flex flex-col flex-1 p-5 gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <Link
              to={`/events/${event._id}`}
              className="text-base font-bold text-white hover:text-violet-300 transition-colors"
            >
              {event.title}
            </Link>
            <p className="text-xs text-slate-500 mt-0.5">
              Registered on {formatDateShort(registeredAt)}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Badge
              label={status === 'confirmed' ? (past ? 'Past' : 'Confirmed') : 'Cancelled'}
              variant={status === 'cancelled' ? 'cancelled' : past ? 'completed' : 'confirmed'}
            />
          </div>
        </div>

        {/* Event meta */}
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="text-violet-400">📅</span>
            {formatDateShort(event.date)} · {formatTime(event.date)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-violet-400">📍</span>
            {event.location}
          </span>
          {!past && status === 'confirmed' && (
            <span className="flex items-center gap-1.5 text-violet-400 font-medium">
              ⏱ {getDaysUntil(event.date)}
            </span>
          )}
        </div>

        {/* Action */}
        {status === 'confirmed' && !past && (
          <div className="flex items-center gap-3 mt-auto pt-3 border-t border-slate-700/40">
            <Link
              to={`/events/${event._id}`}
              className="text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors"
            >
              View event →
            </Link>
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="ml-auto text-xs font-medium text-red-400 hover:text-red-300 border border-red-500/20 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelling ? 'Cancelling…' : 'Cancel'}
            </button>
          </div>
        )}

        {status === 'cancelled' && (
          <div className="mt-auto pt-3 border-t border-slate-700/40">
            <Link
              to={`/events/${event._id}`}
              className="text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors"
            >
              View event →
            </Link>
          </div>
        )}
      </div>
    </article>
  );
};

// ── Tab Button ────────────────────────────────────────────────────────────────
const TabBtn = ({ active, onClick, children, count }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
      active
        ? 'bg-violet-600/20 border border-violet-500/30 text-violet-300'
        : 'text-slate-400 hover:text-white border border-transparent'
    }`}
  >
    {children}
    {count != null && (
      <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
        active ? 'bg-violet-500/30 text-violet-200' : 'bg-slate-700 text-slate-400'
      }`}>
        {count}
      </span>
    )}
  </button>
);

// ── Page ──────────────────────────────────────────────────────────────────────
const MyEventsPage = () => {
  const { user } = useAuth();
  const [tab,           setTab]           = useState('confirmed');
  const [registrations, setRegistrations] = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [counts,        setCounts]        = useState({ confirmed: 0, cancelled: 0 });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [confirmed, cancelled] = await Promise.all([
        getMyEvents({ status: 'confirmed', limit: 50 }),
        getMyEvents({ status: 'cancelled', limit: 50 }),
      ]);
      setCounts({
        confirmed: confirmed.meta?.total || 0,
        cancelled: cancelled.meta?.total || 0,
      });
      setRegistrations(
        tab === 'confirmed'
          ? confirmed.data || []
          : cancelled.data || []
      );
    } catch {
      setRegistrations([]);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Remove cancelled from confirmed list optimistically
  const handleCancel = (registrationId) => {
    setRegistrations((prev) => prev.filter((r) => r._id !== registrationId));
    setCounts((prev) => ({ ...prev, confirmed: Math.max(0, prev.confirmed - 1) }));
  };

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">My Events</h1>
          <p className="text-slate-400 mt-1 text-sm">
            Welcome back, <span className="text-white font-medium">{user?.name}</span> 👋
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600/15 border border-violet-500/30 text-violet-300 hover:text-violet-200 text-sm font-medium transition-all hover:bg-violet-600/25"
        >
          🎪 Browse Events
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700/40 pb-4">
        <TabBtn active={tab === 'confirmed'} onClick={() => setTab('confirmed')} count={counts.confirmed}>
          ✅ Confirmed
        </TabBtn>
        <TabBtn active={tab === 'cancelled'} onClick={() => setTab('cancelled')} count={counts.cancelled}>
          ✖ Cancelled
        </TabBtn>
      </div>

      {/* Content */}
      {loading ? (
        <Spinner size="lg" className="py-20" />
      ) : registrations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <span className="text-6xl">{tab === 'confirmed' ? '🎟️' : '📭'}</span>
          <h3 className="text-lg font-semibold text-white">
            {tab === 'confirmed' ? 'No upcoming registrations' : 'No cancelled registrations'}
          </h3>
          <p className="text-slate-400 text-sm max-w-xs">
            {tab === 'confirmed'
              ? "You haven't registered for any events yet. Discover exciting events and grab your spot!"
              : "You haven't cancelled any registrations."}
          </p>
          {tab === 'confirmed' && (
            <Link
              to="/events"
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-semibold hover:from-violet-500 hover:to-indigo-500 transition-all"
            >
              Browse Events →
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {registrations.map((reg) => (
            <MyEventCard
              key={reg._id}
              registration={reg}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MyEventsPage;
