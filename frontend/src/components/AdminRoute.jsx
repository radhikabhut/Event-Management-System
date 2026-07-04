/**
 * components/AdminRoute.jsx
 *
 * Guards routes that require admin role.
 * Runs AFTER ProtectedRoute (they are nested in App.jsx):
 *   ProtectedRoute → checks isAuth   → redirects to /login if false
 *   AdminRoute     → checks isAdmin  → redirects to /  if false (403)
 *
 * Why redirect to / instead of showing a 403 page?
 *   A 403 page is a Phase 9 polish item. For now, silent redirect is cleaner.
 *   Can be swapped to <Navigate to="/403" /> when the 403 page is built.
 */

import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const AdminRoute = () => {
  const { isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900">
        <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isAdmin
    ? <Outlet />
    : <Navigate to="/" replace />;
};

export default AdminRoute;
