/**
 * pages/HomePage.jsx — Landing Page
 *
 * Sections:
 *   1. Hero     — animated headline, CTA buttons, floating stat pills
 *   2. Features — 3-column icon grid explaining the platform
 *   3. Events   — live grid of upcoming published events from the API
 *   4. CTA      — sign-up call-to-action banner
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getEvents } from '../services/event.service.js';
import EventCard from '../components/EventCard.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// ── Feature items ─────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: '🎪',
    title: 'Discover Events',
    desc: 'Browse hundreds of upcoming events — from tech summits to cultural festivals.',
  },
  {
    icon: '⚡',
    title: 'Instant Registration',
    desc: 'Reserve your seat in one click. No paperwork, no queues, no hassle.',
  },
  {
    icon: '📊',
    title: 'Smart Dashboard',
    desc: 'Organisers get real-time analytics, attendance stats, and participant management.',
  },
];

// ── Stat Pill ─────────────────────────────────────────────────────────────────
const StatPill = ({ value, label }) => (
  <div className="flex items-center gap-3 bg-white/5 backdrop-blur border border-white/10 rounded-2xl px-5 py-3">
    <span className="text-2xl font-black text-white">{value}</span>
    <span className="text-sm text-slate-400">{label}</span>
  </div>
);

// ── Component ─────────────────────────────────────────────────────────────────
const HomePage = () => {
  const { isAuth } = useAuth();
  const [events,    setEvents]    = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const data = await getEvents({ status: 'published', upcoming: true, limit: 6, sort: 'date' });
        setEvents(data.data || []);
      } catch {
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };
    fetchFeatured();
  }, []);

  return (
    <div className="space-y-24">

      {/* ── 1. HERO ─────────────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-8 text-center overflow-hidden">

        {/* Background orbs */}
        <div className="absolute inset-0 -z-10 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-violet-600/15 rounded-full blur-[120px]" />
          <div className="absolute top-20 left-10 w-72 h-72 bg-indigo-600/10 rounded-full blur-[80px]" />
          <div className="absolute top-20 right-10 w-72 h-72 bg-fuchsia-600/10 rounded-full blur-[80px]" />
        </div>

        {/* Label */}
        <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-semibold px-4 py-1.5 rounded-full mb-6">
          <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-pulse" />
          Live Events Platform
        </div>

        {/* Headline */}
        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black text-white leading-[1.08] tracking-tight max-w-4xl mx-auto">
          Discover &amp;{' '}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-indigo-400 bg-clip-text text-transparent">
            Register
          </span>
          <br />
          for Amazing Events
        </h1>

        <p className="mt-6 text-lg text-slate-400 max-w-xl mx-auto leading-relaxed">
          Browse curated events, reserve your spot instantly, and manage everything
          from one beautiful dashboard.
        </p>

        {/* CTA Buttons */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/events"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold shadow-xl shadow-violet-500/30 transition-all duration-200 hover:scale-[1.03]"
          >
            Browse Events →
          </Link>
          {!isAuth && (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl border border-slate-600 hover:border-slate-500 text-slate-300 hover:text-white font-semibold transition-all duration-200 hover:bg-slate-800/50"
            >
              Create Account
            </Link>
          )}
        </div>

        {/* Stats */}
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <StatPill value="500+"  label="Events hosted" />
          <StatPill value="12k+"  label="Happy attendees" />
          <StatPill value="98%"   label="Satisfaction rate" />
        </div>
      </section>

      {/* ── 2. FEATURES ─────────────────────────────────────────────────── */}
      <section>
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white">Why choose EMS?</h2>
          <p className="text-slate-400 mt-2 text-sm">Everything you need for seamless event management.</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="group relative p-6 rounded-2xl bg-slate-900/60 border border-slate-700/40 hover:border-violet-500/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-500/5"
            >
              {/* Hover glow */}
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-violet-600/5 to-indigo-600/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <span className="text-3xl">{f.icon}</span>
                <h3 className="mt-4 text-base font-bold text-white">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 3. UPCOMING EVENTS ───────────────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-white">Upcoming Events</h2>
            <p className="text-slate-400 mt-1 text-sm">Don't miss what's happening near you.</p>
          </div>
          <Link
            to="/events"
            className="text-sm font-medium text-violet-400 hover:text-violet-300 transition-colors hidden sm:block"
          >
            View all →
          </Link>
        </div>

        {loading ? (
          <Spinner size="lg" className="py-20" />
        ) : events.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <span className="text-5xl">🎪</span>
            <p className="mt-4">No upcoming events yet. Check back soon!</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}

        <div className="text-center mt-8 sm:hidden">
          <Link to="/events" className="text-sm text-violet-400 hover:text-violet-300">
            View all events →
          </Link>
        </div>
      </section>

      {/* ── 4. CTA BANNER ────────────────────────────────────────────────── */}
      {!isAuth && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600/20 to-indigo-600/20 border border-violet-500/20 p-10 text-center">
          <div className="absolute inset-0 -z-10">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-48 bg-violet-600/20 blur-3xl rounded-full" />
          </div>
          <h2 className="text-3xl font-bold text-white">Ready to get started?</h2>
          <p className="text-slate-400 mt-3 max-w-md mx-auto">
            Join thousands of event-goers. Create your free account and never miss an event again.
          </p>
          <Link
            to="/register"
            className="mt-8 inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold shadow-xl shadow-violet-500/30 transition-all duration-200 hover:scale-[1.03]"
          >
            Create free account →
          </Link>
        </section>
      )}

    </div>
  );
};

export default HomePage;
