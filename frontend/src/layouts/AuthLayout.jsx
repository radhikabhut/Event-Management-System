/**
 * layouts/AuthLayout.jsx — Minimal Full-Page Layout for Auth Pages
 *
 * ─── What this layout does ────────────────────────────────────────────────────
 *
 *  1. Renders a rich dark background with floating animated gradient orbs
 *     to create an immersive, premium feel.
 *  2. Centers the auth card (Outlet) both horizontally and vertically.
 *  3. Shows a logo at the top linking back to home.
 *  4. Shows copyright at the bottom.
 *  5. Keeps the layout completely separate from MainLayout —
 *     no Navbar or Footer distraction on auth pages.
 *
 * ─── Why gradient orbs? ───────────────────────────────────────────────────────
 *   Pure dark pages can feel flat. Soft, blurred gradient blobs in the
 *   background add depth and visual interest without distracting from
 *   the form — the primary focus of the page.
 *   They're implemented as CSS blur + opacity, no JavaScript or library needed.
 */

import { Outlet, Link } from 'react-router-dom';

const AuthLayout = () => {
  return (
    <div className="relative min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 py-12 overflow-hidden">

      {/* ── Background Gradient Orbs ────────────────────────────────────── */}
      {/* Top-right violet orb */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-violet-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
      {/* Bottom-left indigo orb */}
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-indigo-600/15 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />
      {/* Center subtle orb */}
      <div className="absolute top-1/2 left-1/2 w-[300px] h-[300px] bg-violet-500/5 rounded-full blur-[80px] -translate-x-1/2 -translate-y-1/2 pointer-events-none" />

      {/* ── Logo ─────────────────────────────────────────────────────────── */}
      <Link
        to="/"
        className="flex items-center gap-2.5 mb-10 group"
      >
        <span className="text-3xl">🗓️</span>
        <span className="text-2xl font-extrabold text-white tracking-tight group-hover:text-violet-300 transition-colors">
          EMS
        </span>
      </Link>

      {/* ── Auth Card (page-specific content rendered by Outlet) ─────────── */}
      <div className="relative z-10 w-full max-w-md">
        <Outlet />
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <p className="mt-10 text-slate-600 text-xs text-center">
        © {new Date().getFullYear()} Event Registration System. All rights reserved.
      </p>
    </div>
  );
};

export default AuthLayout;
