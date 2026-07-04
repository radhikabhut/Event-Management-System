/**
 * pages/AdminDashboardPage.jsx
 *
 * Full Admin Dashboard page with:
 *   - Sidebar panel (General Overview / My Events).
 *   - Statistics card grid showing event and registration metrics.
 *   - Event list table with dynamic utilisation percentages.
 *   - Modal integration for Create, Edit, and View Attendees actions.
 */
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { getAdminStats, getAdminEvents, deleteEvent } from '../services/admin.service.js';
import { formatDateShort } from '../utils/formatters.js';
import Spinner from '../components/ui/Spinner.jsx';
import Badge from '../components/ui/Badge.jsx';
import EventFormModal from '../components/admin/EventFormModal.jsx';
import ParticipantsModal from '../components/admin/ParticipantsModal.jsx';

const AdminDashboardPage = () => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'events'
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals state
  const [formOpen, setFormOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState(null);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);

  // ── Fetch statistics ───────────────────────────────────────────────────────
  const fetchStats = async () => {
    try {
      const data = await getAdminStats();
      setStats(data);
    } catch {
      setStats(null);
    }
  };

  // ── Fetch events list ──────────────────────────────────────────────────────
  const fetchEvents = useCallback(async () => {
    try {
      const params = {
        page,
        limit: 10,
        ...(statusFilter && { status: statusFilter }),
      };
      const res = await getAdminEvents(params);
      setEvents(res.data || []);
      setMeta(res.meta || null);
    } catch {
      setEvents([]);
    }
  }, [page, statusFilter]);

  // Load everything on mount & tab/page updates
  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchStats(), fetchEvents()]);
    setLoading(false);
  }, [fetchEvents]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // ── Delete action ─────────────────────────────────────────────────────────
  const handleDelete = async (eventId) => {
    if (!window.confirm('🚨 WARNING: Deleting this event will PERMANENTLY remove the event and all associated attendee registrations. This action cannot be undone. Proceed?')) {
      return;
    }

    try {
      await deleteEvent(eventId);
      toast.success('Event and registrations deleted successfully.');
      loadDashboardData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete event.');
    }
  };

  // ── Handle Edit click ──────────────────────────────────────────────────────
  const openEditModal = (event) => {
    setEventToEdit(event);
    setFormOpen(true);
  };

  // ── Handle Create click ────────────────────────────────────────────────────
  const openCreateModal = () => {
    setEventToEdit(null);
    setFormOpen(true);
  };

  // ── Handle View Participants click ─────────────────────────────────────────
  const openParticipantsModal = (event) => {
    setSelectedEvent(event);
    setParticipantsOpen(true);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 min-h-[75vh]">
      
      {/* ── 1. SIDEBAR NAVIGATION ────────────────────────────────────────── */}
      <aside className="lg:w-64 flex flex-col gap-2 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 pb-6 lg:pb-0 lg:pr-6">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-3 mb-2">
          Admin Console
        </h2>
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'overview'
              ? 'bg-violet-600/10 border border-violet-500/30 text-violet-300'
              : 'text-slate-400 hover:text-white border border-transparent hover:bg-slate-800/30'
          }`}
        >
          📊 Stats Overview
        </button>
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'events'
              ? 'bg-violet-600/10 border border-violet-500/30 text-violet-300'
              : 'text-slate-400 hover:text-white border border-transparent hover:bg-slate-800/30'
          }`}
        >
          🎪 Manage Events
        </button>
      </aside>

      {/* ── 2. DASHBOARD BODY ────────────────────────────────────────────── */}
      <main className="flex-1 space-y-8">
        
        {loading ? (
          <Spinner size="lg" className="py-32" />
        ) : activeTab === 'overview' ? (
          
          /* ─── TAB: OVERVIEW ────────────────────────────────────────────── */
          <div className="space-y-8">
            {/* Stats Cards Grid */}
            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Total Events Card */}
                <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute top-4 right-4 text-3xl opacity-35">🎪</div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Created Events</p>
                  <p className="text-4xl font-black text-white mt-2">{stats.events?.total || 0}</p>
                  <div className="flex gap-3 text-xs text-slate-400 mt-4">
                    <span>Published: {stats.events?.published || 0}</span>
                    <span>Drafts: {stats.events?.draft || 0}</span>
                  </div>
                </div>

                {/* Most Popular Event Card */}
                <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute top-4 right-4 text-3xl opacity-35">🔥</div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider font-semibold">Most Popular Event</p>
                  {stats.mostPopularEvent ? (
                    <>
                      <p className="text-base font-bold text-white mt-3 truncate">{stats.mostPopularEvent.title}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {stats.mostPopularEvent.confirmedCount} registrations ({Math.round((stats.mostPopularEvent.confirmedCount / stats.mostPopularEvent.capacity) * 100)}% capacity)
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-400 text-sm mt-4">No published events found.</p>
                  )}
                </div>

                {/* Overall Attendance Stat Card */}
                <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute top-4 right-4 text-3xl opacity-35">👥</div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider font-semibold">Registration Status</p>
                  <p className="text-sm text-slate-300 mt-3">
                    Active: {stats.events?.published} live event{stats.events?.published !== 1 ? 's' : ''}
                  </p>
                  <div className="flex gap-3 text-xs text-slate-400 mt-3">
                    <span>Cancelled events: {stats.events?.cancelled || 0}</span>
                    <span>Completed: {stats.events?.completed || 0}</span>
                  </div>
                </div>

              </div>
            )}

            {/* Recent Registrations Table */}
            <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6">
              <h3 className="text-lg font-bold text-white mb-4">🔔 Recent Registrations (Last 5)</h3>
              {stats?.recentRegistrations?.length === 0 ? (
                <p className="text-slate-500 text-sm py-6 text-center">No registrations recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase">
                        <th className="py-2.5 px-3">Participant</th>
                        <th className="py-2.5 px-3">Email</th>
                        <th className="py-2.5 px-3">Event</th>
                        <th className="py-2.5 px-3">Registered At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40 text-sm text-slate-300">
                      {stats?.recentRegistrations?.map((r) => (
                        <tr key={r._id} className="hover:bg-slate-800/20">
                          <td className="py-3 px-3 font-semibold text-white">{r.user?.name}</td>
                          <td className="py-3 px-3">{r.user?.email}</td>
                          <td className="py-3 px-3 truncate max-w-[200px]">{r.event?.title}</td>
                          <td className="py-3 px-3 text-slate-500">{formatDateShort(r.registeredAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

        ) : (
          
          /* ─── TAB: MANAGE EVENTS ────────────────────────────────────────── */
          <div className="space-y-6">
            
            {/* Table Actions Header */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              {/* Filter */}
              <div className="flex items-center gap-2">
                <label htmlFor="statusFilter" className="text-xs text-slate-500 uppercase font-bold">Filter Status:</label>
                <select
                  id="statusFilter"
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white text-xs outline-none focus:ring-1 focus:ring-violet-500"
                >
                  <option value="">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              {/* Add event button */}
              <button
                onClick={openCreateModal}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-sm font-semibold transition-all hover:scale-[1.02]"
              >
                + Add Event
              </button>
            </div>

            {/* Events List Table */}
            {events.length === 0 ? (
              <div className="text-center py-20 text-slate-500 border border-dashed border-slate-700 rounded-2xl">
                <span className="text-5xl">🎪</span>
                <p className="mt-4 text-base">No events found matching current criteria.</p>
                <button onClick={openCreateModal} className="mt-4 text-xs font-semibold text-violet-400 hover:underline">
                  Create your first event now →
                </button>
              </div>
            ) : (
              <div className="bg-slate-900/60 border border-slate-700/40 rounded-2xl p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase">
                        <th className="py-3 px-4">Event Title</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Seats Utilisation</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-sm text-slate-300">
                      {events.map((e) => (
                        <tr key={e._id} className="hover:bg-slate-800/20">
                          <td className="py-3 px-4">
                            <span className="font-bold text-white block max-w-[200px] truncate">{e.title}</span>
                            <span className="text-xs text-slate-500 truncate block max-w-[200px]">{e.location}</span>
                          </td>
                          <td className="py-3 px-4 font-medium">{formatDateShort(e.date)}</td>
                          <td className="py-3 px-4">
                            <Badge label={e.status} variant={e.status} />
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-semibold w-16">
                                {e.confirmedCount} / {e.capacity}
                              </span>
                              <div className="w-24 bg-slate-800 h-1.5 rounded-full overflow-hidden hidden md:block">
                                <div
                                  className={`h-full rounded-full ${
                                    e.utilisationRate >= 100 ? 'bg-red-500' : e.utilisationRate >= 80 ? 'bg-orange-500' : 'bg-violet-500'
                                  }`}
                                  style={{ width: `${Math.min(100, e.utilisationRate)}%` }}
                                />
                              </div>
                              <span className="text-xs text-slate-500">({e.utilisationRate}%)</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openParticipantsModal(e)}
                                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-semibold transition-all"
                                title="View registered participants"
                              >
                                Attendees
                              </button>
                              <button
                                onClick={() => openEditModal(e)}
                                className="px-2 py-1.5 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 hover:text-violet-300 rounded-lg text-xs font-semibold transition-all"
                                title="Edit Event Details"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(e._id)}
                                className="px-2 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 rounded-lg text-xs font-semibold transition-all"
                                title="Delete Event Permanently"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Table Pagination */}
                {meta && meta.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-6 border-t border-slate-800 mt-4">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={!meta.hasPrev}
                      className="px-4.5 py-2 rounded-xl text-xs font-semibold bg-slate-850 border border-slate-700 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      ← Previous
                    </button>
                    <span className="text-xs text-slate-400">
                      Page <span className="text-white font-bold">{meta.page}</span> of {meta.totalPages}
                    </span>
                    <button
                      onClick={() => setPage((p) => p + 1)}
                      disabled={!meta.hasNext}
                      className="px-4.5 py-2 rounded-xl text-xs font-semibold bg-slate-855 border border-slate-700 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      Next →
                    </button>
                  </div>
                )}

              </div>
            )}

          </div>
        )}
      </main>

      {/* ── 3. MODAL FORMS & PARTICIPANTS ───────────────────────────────── */}
      <EventFormModal
        isOpen={formOpen}
        onClose={() => { setFormOpen(false); setEventToEdit(null); }}
        eventToEdit={eventToEdit}
        onSaveSuccess={loadDashboardData}
      />

      <ParticipantsModal
        isOpen={participantsOpen}
        onClose={() => { setParticipantsOpen(false); setSelectedEvent(null); }}
        event={selectedEvent}
      />

    </div>
  );
};

export default AdminDashboardPage;
