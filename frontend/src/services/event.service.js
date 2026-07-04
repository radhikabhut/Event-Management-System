/**
 * services/event.service.js — Event API Calls
 */
import api from './api.js';

export const getEvents = async (params = {}) => {
  const response = await api.get('/events', { params });
  return response.data;
};

export const getEventById = async (id) => {
  const response = await api.get(`/events/${id}`);
  return response.data.data;
};
