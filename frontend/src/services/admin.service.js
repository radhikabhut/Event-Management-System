/**
 * services/admin.service.js — Admin API Calls
 */
import api from './api.js';

export const getAdminStats = async () => {
  const response = await api.get('/admin/stats');
  return response.data.data;
};

export const getAdminEvents = async (params = {}) => {
  const response = await api.get('/admin/events', { params });
  return response.data;
};

export const getEventParticipants = async (eventId, params = {}) => {
  const response = await api.get(`/admin/events/${eventId}/participants`, { params });
  return response.data;
};

export const createEvent = async (eventData) => {
  const response = await api.post('/events', eventData);
  return response.data.data;
};

export const updateEvent = async (eventId, eventData) => {
  const response = await api.put(`/events/${eventId}`, eventData);
  return response.data.data;
};

export const deleteEvent = async (eventId) => {
  const response = await api.delete(`/events/${eventId}`);
  return response.data;
};
