import axios from 'axios';

function normalizeApiBaseUrl(rawUrl) {
  const cleaned = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

const configuredUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
const API_BASE_URL =
  configuredUrl || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api' : '');

if (import.meta.env.PROD && !API_BASE_URL) {
  // Never silently point production traffic at localhost
  console.error(
    'SmartRecruit AI: VITE_API_BASE_URL is not configured. Set it in your Vercel project Environment Variables to your Render backend URL (e.g. https://your-backend.onrender.com/api).'
  );
}

export const api = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 60000, // Accommodates Render free-tier cold start wake-up
});

api.interceptors.request.use((config) => {
  if (!API_BASE_URL) {
    return Promise.reject(
      new Error(
        'Backend API URL is not configured. Set VITE_API_BASE_URL in Vercel Environment Variables and redeploy.'
      )
    );
  }
  const token = localStorage.getItem('sr_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isCancel(err) || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
      return Promise.reject(err);
    }
    const message =
      err?.response?.data?.detail ||
      (err?.code === 'ECONNABORTED'
        ? 'The backend took too long to respond (it may be waking up from sleep). Please try again in a few seconds.'
        : null) ||
      err?.message ||
      'Network error. Unable to reach the backend API.';
    return Promise.reject(new Error(message));
  }
);

export function getApiBaseUrl() {
  return API_BASE_URL;
}
