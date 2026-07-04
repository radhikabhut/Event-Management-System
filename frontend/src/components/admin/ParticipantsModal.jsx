/**
 * components/admin/ParticipantsModal.jsx
 *
 * Popup listing all registered users for a selected event.
 * Shows Name, Email, and Registration date.
 * Includes search bar and utilisation stats.
 */
import { useState, useEffect } from 'react';
import { getEventParticipants } from '../../services/admin.service.js';
import { formatDateShort } from '../../utils/formatters.js';
import Spinner from '../ui/Spinner.jsx';
import Badge from '../ui/Badge.jsx';

const ParticipantsModal = ({ isOpen, onClose, event }) => {
  const [participants, setParticipants] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!event || !isOpen) return;

    const fetchParticipants = async () => {
      setLoading(true);
      try {
        const params = {
          page,
          limit: 10,
          ...(search && { search }),
        };
        const res = await getEventParticipants(event._id, params);
        setParticipants(res.data || []);
        setStats(res.meta?.event || null);
        setTotalPages(res.meta?.totalPages || 1);
      } catch {
        setParticipants([]);
      } finally {
        setLoading(false);
      }
    };

    // Debounce search input
    const timer = setTimeout(() => {
      fetchParticipants();
    }, search ? 400 : 0);

    return () => clearTimeout(timer);
  }, [event, isOpen, search, page]);

  // Reset page when search term changes
  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  if (!isOpen || !event) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/60 rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
          <div>
            <h2 className="text-xl font-bold text-white">👥 Participants</h2>
            <p className="text-xs text-slate-400 mt-1">{event.title}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Stats Summary Panel */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-800/40 border border-slate-700/30 mb-6">
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">Confirmed</p>
              <p className="text-lg font-black text-emerald-400 mt-0.5">{stats.confirmed} / {stats.capacity}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">Cancelled</p>
              <p className="text-lg font-black text-red-400 mt-0.5">{stats.cancelled}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">Seats Left</p>
              <p className="text-lg font-black text-violet-400 mt-0.5">{stats.seatsRemaining}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase">Utilisation Rate</p>
              <p className="text-lg font-black text-white mt-0.5">{stats.utilisationRate}</p>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="relative mb-6">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">🔍</span>
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search attendees by name or email..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white text-sm placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
          />
        </div>

        {/* Participants Table */}
        {loading ? (
          <Spinner size="md" className="py-20" />
        ) : participants.length === 0 ? (
          <div className="text-center py-20 text-slate-500 border border-dashed border-slate-700 rounded-xl">
            <p className="text-base">👥 No participants registered yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase">
                    <th className="py-3 px-4">Attendee</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Registration Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Special Requests</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm text-slate-300">
                  {participants.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-semibold text-white">
                        {p.participant?.name || 'Deleted Account'}
                      </td>
                      <td className="py-3 px-4 truncate max-w-[200px]">
                        {p.participant?.email || 'N/A'}
                      </td>
                      <td className="py-3 px-4">
                        {formatDateShort(p.registrationDate || p.registeredAt)}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          label={p.status}
                          variant={p.status === 'confirmed' ? 'confirmed' : p.status === 'cancelled' ? 'cancelled' : 'default'}
                        />
                      </td>
                      <td className="py-3 px-4 italic text-slate-500 max-w-[150px] truncate">
                        {p.notes || 'None'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4 border-t border-slate-800">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  ← Prev
                </button>
                <span className="text-xs text-slate-400">
                  Page <span className="text-white font-semibold">{page}</span> of {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ParticipantsModal;
