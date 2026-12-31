import { apiFetch } from './client.js';

export function getStudyNotesApi(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return apiFetch(`/api/study/notes${query ? `?${query}` : ''}`);
}

export function createStudyNoteApi(payload) {
  return apiFetch('/api/study/notes', {
    method: 'POST',
    body: payload,
  });
}

export function updateStudyNoteApi(id, payload) {
  return apiFetch(`/api/study/notes/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteStudyNoteApi(id) {
  return apiFetch(`/api/study/notes/${id}`, {
    method: 'DELETE',
  });
}

export function restoreStudyNoteApi(id) {
  return apiFetch(`/api/study/notes/${id}/restore`, {
    method: 'POST',
  });
}

export function getPomodoroSessionsApi() {
  return apiFetch('/api/study/pomodoro');
}

export function createPomodoroSessionApi(payload) {
  return apiFetch('/api/study/pomodoro', {
    method: 'POST',
    body: payload,
  });
}
