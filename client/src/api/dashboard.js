import { apiFetch } from './client.js';

export function getDashboardSummaryApi(now) {
  return apiFetch(`/api/dashboard/summary?now=${encodeURIComponent(now)}`);
}
