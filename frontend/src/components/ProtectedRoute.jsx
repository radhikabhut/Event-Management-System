/**
 * components/ProtectedRoute.jsx
 *
 * Guards routes that require authentication.
 * If not authenticated → redirects to /login, preserving the originally
 * intended URL in `state.from` so after login we can redirect back.
 * While auth state is loading (initial session restore) → shows a spinner
 * so the user doesn't see a flash-redirect to /login on page refresh.
 */

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ProtectedRoute = () => {
  const { isAuth, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900">
        <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isAuth
    ? <Outlet />
    : <Navigate to="/login" state={{ from: location }} replace />;
};

export default ProtectedRoute;
