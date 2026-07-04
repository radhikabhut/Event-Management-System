/**
 * services/registration.service.js — Registration API Calls
 */
import api from './api.js';

export const registerForEvent = async (eventId) => {
  const response = await api.post(`/registrations/${eventId}`);
  return response.data;
};

export const cancelRegistration = async (eventId) => {
  const response = await api.delete(`/registrations/${eventId}/cancel`);
  return response.data;
};

export const getMyEvents = async (params = {}) => {
  const response = await api.get('/registrations/my-events', { params });
  return response.data;
};
