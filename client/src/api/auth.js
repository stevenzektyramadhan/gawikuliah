import { apiFetch } from './client.js';

export function registerApi(payload) {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: payload,
  });
}

export function loginApi(payload) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: payload,
  });
}

export function getMeApi() {
  return apiFetch('/api/auth/me');
}

export function updateProfileApi(payload) {
  return apiFetch('/api/auth/profile', {
    method: 'PUT',
    body: payload,
  });
}

export function changePasswordApi(payload) {
  return apiFetch('/api/auth/password', {
    method: 'PUT',
    body: payload,
  });
}

export function deleteAccountApi(payload) {
  return apiFetch('/api/auth/me', {
    method: 'DELETE',
    body: payload,
  });
}

export function forgotPasswordApi(payload) {
  return apiFetch('/api/auth/forgot-password', {
    method: 'POST',
    auth: false,
    body: payload,
  });
}

export function resetPasswordApi(payload) {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    auth: false,
    body: payload,
  });
}
