/**
 * pages/EventsPage.jsx — Searchable, Filterable Event Listing
 *
 * Features:
 *   - Live search with 500ms debounce (avoids API call per keystroke)
 *   - Status filter tabs (All / Upcoming / Open)
 *   - Responsive 3-column event card grid
 *   - Pagination (prev / next + page indicator)
 *   - Empty and loading states
 */

import { useState, useEffect, useCallback } from 'react';
import { getEvents } from '../services/event.service.js';
import EventCard from '../components/EventCard.jsx';
import Spinner from '../components/ui/Spinner.jsx';

const LIMIT = 9;

const EventsPage = () => {
  const [events,   setEvents]   = useState([]);
  const [meta,     setMeta]     = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState('');
  const [upcoming, setUpcoming] = useState(false);
  const [page,     setPage]     = useState(1);

  // ── Debounced fetch ───────────────────────────────────────────────────────
  const fetchEvents = useCallback(async (params) => {
    setLoading(true);
    try {
      const data = await getEvents(params);
      setEvents(data.data   || []);
      setMeta(data.meta     || null);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-fetch whenever search / upcoming / page changes
  // Debounce search by 500ms so we don't hit the API every keystroke
  useEffect(() => {
    const params = {
      status: 'published',
      limit:  LIMIT,
      page,
      sort:   'date',
      ...(search   && { search }),
      ...(upcoming && { upcoming: true }),
    };

    const timer = setTimeout(() => fetchEvents(params), search ? 500 : 0);
    return () => clearTimeout(timer);
  }, [search, upcoming, page, fetchEvents]);

  // Reset to page 1 when filters change
  const handleSearch   = (v) => { setPage(1); setSearch(v); };
  const handleUpcoming = (v) => { setPage(1); setUpcoming(v); };

  return (
    <div className="space-y-8">

      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-violet-600/15 to-indigo-600/15 border border-violet-500/20 p-8">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/20 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2" />
        </div>
        <h1 className="text-3xl font-bold text-white">Explore Events</h1>
        <p className="text-slate-400 mt-1 text-sm">
          {meta ? `${meta.total} event${meta.total !== 1 ? 's' : ''} available` : 'Discover your next experience'}
        </p>
      </div>

      {/* ── Filters Bar ─────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3">

        {/* Search input */}
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">🔍</span>
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search events by title or description…"
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white text-sm placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
          />
        </div>

        {/* Upcoming toggle */}
        <button
          onClick={() => handleUpcoming(!upcoming)}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl border text-sm font-medium transition-all duration-200 whitespace-nowrap ${
            upcoming
              ? 'bg-violet-600/20 border-violet-500/50 text-violet-300'
              : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:text-white hover:border-slate-600'
          }`}
        >
          <span>📅</span> Upcoming only
          {upcoming && <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-pulse" />}
        </button>
      </div>

      {/* ── Event Grid ──────────────────────────────────────────────────── */}
      {loading ? (
        <Spinner size="lg" className="py-24" />
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center gap-4">
          <span className="text-6xl">🔍</span>
          <h3 className="text-lg font-semibold text-white">No events found</h3>
          <p className="text-slate-400 text-sm max-w-xs">
            {search ? `No results for "${search}". Try a different search term.` : 'No events available right now. Check back soon!'}
          </p>
          {search && (
            <button onClick={() => handleSearch('')} className="text-violet-400 hover:text-violet-300 text-sm underline">
              Clear search
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <EventCard key={event._id} event={event} />
          ))}
        </div>
      )}

      {/* ── Pagination ──────────────────────────────────────────────────── */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!meta.hasPrev || loading}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            ← Previous
          </button>

          <span className="text-sm text-slate-400">
            Page <span className="text-white font-semibold">{meta.page}</span> of{' '}
            <span className="text-white font-semibold">{meta.totalPages}</span>
          </span>

          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!meta.hasNext || loading}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
};

export default EventsPage;
