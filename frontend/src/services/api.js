/**
 * services/api.js — Axios Instance (API Client)
 *
 * Why a custom instance instead of raw axios?
 *   - Sets the baseURL once — no repeating it in every service file.
 *   - Attaches the Authorization header automatically on every request.
 *   - Intercepts 401 responses to attempt a silent token refresh,
 *     then retries the original request — transparent to all callers.
 *   - Centralises error normalisation so individual service files stay clean.
 */

import axios from 'axios';

// ─── Create Instance ──────────────────────────────────────────────────────────
const api = axios.create({
  baseURL:         import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true,   // send httpOnly cookies (refresh token) automatically
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor — Attach Access Token ────────────────────────────────
/**
 * Before every request, read the access token from memory (localStorage is
 * intentionally avoided — it's vulnerable to XSS).
 *
 * The token is stored on the `api` instance itself at login/refresh
 * via api.defaults.headers.common['Authorization'] = `Bearer ${token}`.
 * That approach keeps the token in JS heap memory, not persistent storage.
 */
api.interceptors.request.use(
  (config) => config,   // token already attached via defaults — nothing to do here
  (error)  => Promise.reject(error)
);

// ─── Response Interceptor — Silent Token Refresh ──────────────────────────────
/**
 * If any request returns 401 (Unauthorized), it likely means the access token
 * has expired. We:
 *   1. Call POST /api/auth/refresh (the httpOnly cookie sends the refresh token).
 *   2. Store the new access token in api.defaults.
 *   3. Retry the original failed request with the new token.
 *   4. If refresh itself fails (refresh token also expired) → redirect to /login.
 *
 * _retry flag prevents infinite retry loops if /refresh itself returns 401.
 */
let isRefreshing   = false;
let failedRequests = []; // queue of requests waiting for the new token

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Only attempt refresh for 401 errors, not for the /refresh endpoint itself
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;

      if (isRefreshing) {
        // Another request is already refreshing — queue this one
        return new Promise((resolve, reject) => {
          failedRequests.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const { data } = await api.post('/auth/refresh');
        const newToken = data.data.accessToken;

        // Update default auth header for all future requests
        api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

        // Retry all queued requests with the new token
        failedRequests.forEach(({ resolve }) => resolve(newToken));
        failedRequests = [];

        // Retry the original request
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return api(originalRequest);

      } catch (refreshError) {
        // Refresh failed — clear the token and redirect to login
        failedRequests.forEach(({ reject }) => reject(refreshError));
        failedRequests = [];
        delete api.defaults.headers.common['Authorization'];
        window.location.href = '/login';
        return Promise.reject(refreshError);

      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
