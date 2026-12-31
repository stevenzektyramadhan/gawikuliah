import { apiFetch } from './client.js';

export function getCoursesApi(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return apiFetch(`/api/courses${query ? `?${query}` : ''}`);
}

export function createCourseApi(payload) {
  return apiFetch('/api/courses', {
    method: 'POST',
    body: payload,
  });
}

export function updateCourseApi(id, payload) {
  return apiFetch(`/api/courses/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function archiveCourseApi(id, isArchived) {
  return apiFetch(`/api/courses/${id}/archive`, {
    method: 'PATCH',
    body: { is_archived: isArchived },
  });
}

export function updateCourseAttendanceApi(id, action) {
  return apiFetch(`/api/courses/${id}/attendance`, {
    method: 'PATCH',
    body: { action },
  });
}

export function updateCourseGradeApi(id, payload) {
  return apiFetch(`/api/courses/${id}/grade`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteCourseApi(id) {
  return apiFetch(`/api/courses/${id}`, {
    method: 'DELETE',
  });
}

export function restoreCourseApi(id) {
  return apiFetch(`/api/courses/${id}/restore`, {
    method: 'POST',
  });
}
