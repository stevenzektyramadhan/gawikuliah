import { apiFetch } from './client.js';

export function getSchedulesApi(params = {}) {
  const searchParams = new URLSearchParams();
  if (typeof params === 'number' || typeof params === 'string') {
    if (params) searchParams.set('hari', String(params));
  } else if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.set(key, String(value));
      }
    });
  }
  const query = searchParams.toString();
  return apiFetch(`/api/schedules${query ? `?${query}` : ''}`);
}

export function createScheduleApi(payload) {
  return apiFetch('/api/schedules', {
    method: 'POST',
    body: payload,
  });
}

export function updateScheduleApi(id, payload) {
  return apiFetch(`/api/schedules/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteScheduleApi(id) {
  return apiFetch(`/api/schedules/${id}`, {
    method: 'DELETE',
  });
}

export function restoreScheduleApi(id) {
  return apiFetch(`/api/schedules/${id}/restore`, {
    method: 'POST',
  });
}
