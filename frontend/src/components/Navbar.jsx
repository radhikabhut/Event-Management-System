/**
 * components/Navbar.jsx — Responsive Top Navigation Bar
 *
 * ─── What this component does ────────────────────────────────────────────────
 *
 *  1. Brand logo with link to home.
 *  2. Desktop nav links — auth-aware (shows My Events / Dashboard only when needed).
 *  3. User menu (desktop) — avatar initials → dropdown with links + logout.
 *  4. Login / Register buttons for guests.
 *  5. Mobile hamburger menu → slide-down panel with the same links.
 *  6. Active link highlighting via NavLink + activeClassName.
 *  7. Scroll-aware top border — adds shadow when page is scrolled down.
 *
 * ─── Auth-awareness logic ────────────────────────────────────────────────────
 *   isAuth  → show My Events, user menu; hide Login/Register
 *   isAdmin → show Admin Dashboard link in user menu
 *   !isAuth → show Login button + Register CTA button
 *
 * ─── Logout flow ─────────────────────────────────────────────────────────────
 *   1. handleLogout() calls AuthContext.logout()
 *      → which calls logoutService() → POST /api/auth/logout → clears cookie
 *      → then deletes api.defaults Authorization header
 *      → then dispatches AUTH_LOGOUT → sets user: null
 *   2. After context clears, navigate('/login') redirects the user.
 *   3. ProtectedRoute will enforce this on any protected page refresh.
 */

import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext.jsx';

// ─── Helper: Avatar initials from user name ────────────────────────────────
const getInitials = (name = '') =>
  name.trim().split(' ').map((w) => w[0]?.toUpperCase()).slice(0, 2).join('');

// ─── Active link class helper ──────────────────────────────────────────────
const navLinkClass = ({ isActive }) =>
  `text-sm font-medium transition-colors duration-150 ${
    isActive
      ? 'text-white'
      : 'text-slate-400 hover:text-white'
  }`;

// ─── Component ─────────────────────────────────────────────────────────────
const Navbar = () => {
  const { isAuth, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const [menuOpen,      setMenuOpen]      = useState(false); // mobile menu
  const [dropdownOpen,  setDropdownOpen]  = useState(false); // user dropdown
  const [scrolled,      setScrolled]      = useState(false); // scroll shadow

  const dropdownRef = useRef(null);

  // ── Scroll shadow detection ──────────────────────────────────────────────
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ── Close dropdown when clicking outside ────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ── Close mobile menu on route change ────────────────────────────────────
  const closeMobile = () => setMenuOpen(false);

  // ── Logout ────────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    setDropdownOpen(false);
    setMenuOpen(false);
    try {
      await logout();
      toast.info('You have been logged out.');
      navigate('/login');
    } catch {
      toast.error('Logout failed. Please try again.');
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <header
      className={`
        sticky top-0 z-50 w-full
        bg-slate-950/80 backdrop-blur-lg
        border-b border-slate-800/60
        transition-shadow duration-300
        ${scrolled ? 'shadow-lg shadow-black/30' : ''}
      `}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">

        {/* ── Logo ────────────────────────────────────────────────────── */}
        <Link
          to="/"
          className="flex items-center gap-2 shrink-0 group"
          onClick={closeMobile}
        >
          <span className="text-xl">🗓️</span>
          <span className="font-extrabold text-white text-lg tracking-tight">
            EMS
          </span>
        </Link>

        {/* ── Desktop Nav Links ────────────────────────────────────────── */}
        <div className="hidden md:flex items-center gap-7">
          <NavLink to="/events"    className={navLinkClass}>Events</NavLink>
          {isAuth && (
            <NavLink to="/my-events" className={navLinkClass}>My Events</NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>Dashboard</NavLink>
          )}
        </div>

        {/* ── Desktop Right Section ────────────────────────────────────── */}
        <div className="hidden md:flex items-center gap-3">
          {isAuth ? (
            // ── User Avatar Dropdown ─────────────────────────────────────
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex items-center gap-2 group focus:outline-none"
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
              >
                {/* Avatar circle with initials */}
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold shadow-md ring-2 ring-violet-500/30 group-hover:ring-violet-500/60 transition-all">
                  {getInitials(user?.name)}
                </div>
                <div className="text-left hidden lg:block">
                  <p className="text-sm font-medium text-white leading-none">{user?.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5 capitalize">{user?.role}</p>
                </div>
                {/* Chevron */}
                <svg className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown menu */}
              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-slate-900 border border-slate-700/60 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                  {/* User info header */}
                  <div className="px-4 py-3 border-b border-slate-700/50">
                    <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user?.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/my-events"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                    >
                      <span>📅</span> My Events
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <span>⚙️</span> Admin Dashboard
                      </Link>
                    )}

                    <div className="border-t border-slate-700/50 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                      >
                        <span>🚪</span> Sign out
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

          ) : (
            // ── Guest Buttons ────────────────────────────────────────────
            <>
              <NavLink
                to="/login"
                className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Sign in
              </NavLink>
              <NavLink
                to="/register"
                className="text-sm font-semibold px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-lg shadow-violet-500/25 transition-all duration-200 hover:scale-[1.02]"
              >
                Get started
              </NavLink>
            </>
          )}
        </div>

        {/* ── Mobile Hamburger ─────────────────────────────────────────── */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Toggle menu"
        >
          {menuOpen ? (
            // X icon
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            // Hamburger icon
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </nav>

      {/* ── Mobile Menu Panel ─────────────────────────────────────────── */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-800/60 bg-slate-950/95 backdrop-blur-lg px-4 py-4 space-y-1">

          <NavLink to="/events"    onClick={closeMobile} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
            🎪 Events
          </NavLink>

          {isAuth && (
            <NavLink to="/my-events" onClick={closeMobile} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
              📅 My Events
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin" onClick={closeMobile} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>
              ⚙️ Admin Dashboard
            </NavLink>
          )}

          {/* Mobile auth section */}
          <div className="pt-3 border-t border-slate-800/60 space-y-2">
            {isAuth ? (
              <>
                <div className="flex items-center gap-3 px-3 py-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                    {getInitials(user?.name)}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{user?.name}</p>
                    <p className="text-xs text-slate-400">{user?.email}</p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                >
                  🚪 Sign out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={closeMobile} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/50 transition-colors">
                  Sign in
                </NavLink>
                <NavLink to="/register" onClick={closeMobile} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-sm font-semibold text-white">
                  Get started
                </NavLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
