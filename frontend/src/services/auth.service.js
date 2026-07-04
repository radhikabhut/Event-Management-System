/**
 * services/auth.service.js — Auth API Calls
 *
 * Thin wrapper around the Axios instance.
 * Each function maps to one backend endpoint.
 * No business logic here — just HTTP calls + response unwrapping.
 */

import api from './api.js';

/**
 * register — POST /api/auth/register
 * @param {{ name, email, password }} data
 * @returns {{ user, accessToken }}
 */
export const register = async (data) => {
  const response = await api.post('/auth/register', data);
  return response.data.data;
};

/**
 * login — POST /api/auth/login
 * Attaches the returned access token to all future Axios requests.
 * @param {{ email, password }} data
 * @returns {{ user, accessToken }}
 */
export const login = async (data) => {
  const response = await api.post('/auth/login', data);
  const { user, accessToken } = response.data.data;
  api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
  return { user, accessToken };
};

/**
 * logout — POST /api/auth/logout
 * Clears the Authorization header from the Axios instance.
 */
export const logout = async () => {
  await api.post('/auth/logout');
  delete api.defaults.headers.common['Authorization'];
};

/**
 * getMe — GET /api/auth/me
 * @returns {{ user }}
 */
export const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data.data.user;
};

/**
 * refreshToken — POST /api/auth/refresh
 * Called automatically by the Axios interceptor.
 * @returns {{ user, accessToken }}
 */
export const refreshToken = async () => {
  const response = await api.post('/auth/refresh');
  return response.data.data;
};
