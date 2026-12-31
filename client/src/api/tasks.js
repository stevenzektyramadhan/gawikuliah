import { apiFetch } from './client.js';

export function getTasksApi(params = {}) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();
  return apiFetch(`/api/tasks${query ? `?${query}` : ''}`);
}

export function createTaskApi(payload) {
  return apiFetch('/api/tasks', {
    method: 'POST',
    body: payload,
  });
}

export function updateTaskApi(id, payload) {
  return apiFetch(`/api/tasks/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function updateTaskStatusApi(id, status) {
  return apiFetch(`/api/tasks/${id}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

export function addSubtaskApi(taskId, judul) {
  return apiFetch(`/api/tasks/${taskId}/subtasks`, {
    method: 'POST',
    body: { judul },
  });
}

export function updateSubtaskApi(taskId, subtaskId, payload) {
  return apiFetch(`/api/tasks/${taskId}/subtasks/${subtaskId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteSubtaskApi(taskId, subtaskId) {
  return apiFetch(`/api/tasks/${taskId}/subtasks/${subtaskId}`, {
    method: 'DELETE',
  });
}

export function deleteTaskApi(id) {
  return apiFetch(`/api/tasks/${id}`, {
    method: 'DELETE',
  });
}

export function restoreTaskApi(id) {
  return apiFetch(`/api/tasks/${id}/restore`, {
    method: 'POST',
  });
}

export function sendTaskRemindersApi(now) {
  return apiFetch('/api/tasks/send-reminders', {
    method: 'POST',
    body: now ? { now } : {},
  });
}
