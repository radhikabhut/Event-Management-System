/**
 * App.jsx — React Router Configuration
 *
 * Route tree:
 *
 *   /                        MainLayout
 *   ├─ /                     HomePage          (public)
 *   ├─ /events               EventsPage        (public)
 *   ├─ /events/:id           EventDetailPage   (public)
 *   │
 *   ├─ [ProtectedRoute]      requires isAuth
 *   │   ├─ /my-events        MyEventsPage
 *   │   │
 *   │   └─ [AdminRoute]      requires isAdmin
 *   │       └─ /admin        AdminDashboardPage
 *   │
 *   └─ *                     NotFound (404)
 *
 *   /                        AuthLayout
 *   ├─ /login                LoginPage         (public, redirect if auth'd)
 *   └─ /register             RegisterPage      (public, redirect if auth'd)
 *
 * Why nested routes with layouts?
 *   React Router v6 layout routes use <Outlet /> to render child routes
 *   inside the parent layout. This means:
 *     - MainLayout renders ONCE and its children (pages) swap inside it.
 *     - No re-mounting of Navbar/Footer on every navigation.
 *     - Layouts are colocated with their route definitions here.
 *
 * Why ProtectedRoute → AdminRoute nesting?
 *   The two guards are composable:
 *     ProtectedRoute: are you logged in?        → if no, /login
 *     AdminRoute:     are you an admin?         → if no, /
 *   Nesting ensures both checks run in order.
 *   A non-admin user hitting /admin passes ProtectedRoute
 *   but is caught by AdminRoute → redirected to /.
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import MainLayout  from './layouts/MainLayout.jsx';
import AuthLayout  from './layouts/AuthLayout.jsx';

// Route Guards
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminRoute     from './components/AdminRoute.jsx';

// Pages
import HomePage           from './pages/HomePage.jsx';
import LoginPage          from './pages/LoginPage.jsx';
import RegisterPage       from './pages/RegisterPage.jsx';
import EventsPage         from './pages/EventsPage.jsx';
import EventDetailPage    from './pages/EventDetailPage.jsx';
import MyEventsPage       from './pages/MyEventsPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

// ─── 404 Page (inline — will be extracted in Phase 9) ────────────────────────
const NotFoundPage = () => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
    <p className="text-8xl font-black text-violet-500">404</p>
    <h1 className="text-3xl font-bold text-white mt-4">Page Not Found</h1>
    <p className="text-slate-400 mt-2">The page you're looking for doesn't exist.</p>
    <a href="/" className="mt-6 text-violet-400 hover:text-violet-300 underline text-sm">
      ← Back to Home
    </a>
  </div>
);

// ─── App ──────────────────────────────────────────────────────────────────────
const App = () => {
  return (
    <BrowserRouter>
      <Routes>

        {/* ── Auth Layout (no Navbar) ─────────────────────────────────────── */}
        <Route element={<AuthLayout />}>
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* ── Main Layout (with Navbar + Footer) ─────────────────────────── */}
        <Route element={<MainLayout />}>

          {/* Public routes */}
          <Route index            element={<HomePage />} />
          <Route path="/events"   element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />

          {/* Protected routes — must be authenticated */}
          <Route element={<ProtectedRoute />}>
            <Route path="/my-events" element={<MyEventsPage />} />

            {/* Admin routes — must be authenticated + admin role */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>
          </Route>

          {/* 404 — catch-all inside MainLayout so Navbar is visible */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
};

export default App;
