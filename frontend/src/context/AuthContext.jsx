/**
 * context/AuthContext.jsx — Global Authentication State
 *
 * Why React Context for auth?
 *   Auth state (who is logged in, their role) is needed across the entire app:
 *     - Navbar shows user name or Login button
 *     - ProtectedRoute redirects unauthenticated users
 *     - AdminRoute blocks non-admin users
 *     - Pages show personalised content
 *
 *   Prop-drilling this through every component tree would be unmanageable.
 *   Context provides a single source of truth accessible anywhere.
 *
 * State shape:
 *   user       → null | { _id, name, email, role }
 *   isLoading  → true while we're checking if a session exists on app load
 *   isAuth     → boolean convenience flag
 *   isAdmin    → boolean convenience flag
 *
 * On mount: attempts a silent token refresh to restore the session.
 *   If the user has a valid httpOnly refresh token cookie, they stay
 *   logged in across page refreshes without seeing a login screen.
 */

import { createContext, useContext, useEffect, useReducer, useCallback } from 'react';
import api from '../services/api.js';
import { login as loginService, logout as logoutService, getMe } from '../services/auth.service.js';

// ─── Context & Initial State ──────────────────────────────────────────────────

const AuthContext = createContext(null);

const initialState = {
  user:      null,
  isLoading: true,   // true on first load — we don't know session status yet
  error:     null,
};

// ─── Reducer ─────────────────────────────────────────────────────────────────

/**
 * authReducer — Pure function that computes next auth state.
 * Using useReducer instead of multiple useState calls keeps all
 * auth state transitions in one predictable place.
 */
const authReducer = (state, action) => {
  switch (action.type) {
    case 'AUTH_LOADING':
      return { ...state, isLoading: true, error: null };

    case 'AUTH_SUCCESS':
      return { ...state, user: action.payload, isLoading: false, error: null };

    case 'AUTH_ERROR':
      return { ...state, user: null, isLoading: false, error: action.payload };

    case 'AUTH_LOGOUT':
      return { ...state, user: null, isLoading: false, error: null };

    default:
      return state;
  }
};

// ─── Provider ────────────────────────────────────────────────────────────────

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // ── Restore session on app mount ──────────────────────────────────────────
  /**
   * On every page load/refresh, attempt a silent token refresh.
   * The httpOnly cookie is sent automatically — if valid, we get a
   * new access token + user data and the user sees their session restored.
   * If the cookie is missing or expired, we silently fail → user sees login.
   */
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const { data } = await api.post('/auth/refresh');
        const { user, accessToken } = data.data;
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        dispatch({ type: 'AUTH_SUCCESS', payload: user });
      } catch {
        // No valid session — this is not an error, just unauthenticated state
        dispatch({ type: 'AUTH_ERROR', payload: null });
      }
    };

    restoreSession();
  }, []);

  // ── Auth Actions ──────────────────────────────────────────────────────────

  const login = useCallback(async (credentials) => {
    dispatch({ type: 'AUTH_LOADING' });
    const { user, accessToken } = await loginService(credentials);
    api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    dispatch({ type: 'AUTH_SUCCESS', payload: user });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutService();
    } finally {
      delete api.defaults.headers.common['Authorization'];
      dispatch({ type: 'AUTH_LOGOUT' });
    }
  }, []);

  // ── Derived convenience flags ─────────────────────────────────────────────
  const isAuth  = !!state.user;
  const isAdmin = state.user?.role === 'admin';

  const value = {
    user:      state.user,
    isLoading: state.isLoading,
    isAuth,
    isAdmin,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// ─── Custom Hook ─────────────────────────────────────────────────────────────

/**
 * useAuth — Consume the AuthContext.
 * Always use this hook instead of useContext(AuthContext) directly.
 * Throws if used outside AuthProvider — catches misuse early.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return context;
};

export default AuthContext;
