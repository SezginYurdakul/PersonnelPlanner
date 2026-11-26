import axios from 'axios';
import i18n from '../lib/i18n';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001';

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
  },
});

// The API answers in the UI's language until it knows the user, then in theirs.
apiClient.interceptors.request.use((config) => {
  config.headers['Accept-Language'] = i18n.language;
  return config;
});

/**
 * Laravel Sanctum's SPA auth requires the CSRF cookie to be fetched once
 * (from the app root, not the /api prefix) before any stateful request.
 */
export async function ensureCsrfCookie(): Promise<void> {
  await axios.get(`${API_BASE_URL}/sanctum/csrf-cookie`, { withCredentials: true });
}
