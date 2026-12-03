import axios from 'axios';
import { API_BASE_URL } from '@/config/env';
import { tokenStorage } from '@/lib/storage';
import { ENDPOINTS } from './endpoints';

/**
 * Single HTTP client for the whole app.
 * - attaches the bearer token
 * - normalizes errors into ApiError { status, code, message, errors }
 * - broadcasts "auth:unauthorized" on 401 so the AuthProvider can sign the user out
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const lang = document.documentElement.lang;
  if (lang) config.headers['Accept-Language'] = lang;
  return config;
});

export class ApiError extends Error {
  constructor({ status = 0, code = 'NETWORK_ERROR', message = 'Network error', errors = null, details = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.details = details;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? 0;
    const payload = error.response?.data ?? {};
    const isLogin = error.config?.url?.includes(ENDPOINTS.auth.login);
    if (status === 401 && !isLogin) {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
    return Promise.reject(
      new ApiError({
        status,
        code: payload.code ?? (status ? `HTTP_${status}` : 'NETWORK_ERROR'),
        message: payload.message ?? error.message,
        // field errors for forms: { fieldName: 'rule' }  (mock sends details in "errors")
        errors: payload.errors && !Array.isArray(payload.errors) && typeof payload.errors === 'object' ? payload.errors : null,
        details: payload.errors ?? null,
      }),
    );
  },
);

/** Small helpers that unwrap axios responses. */
export const http = {
  get: (url, params) => apiClient.get(url, { params }).then((r) => r.data),
  post: (url, body) => apiClient.post(url, body).then((r) => r.data),
  put: (url, body) => apiClient.put(url, body).then((r) => r.data),
  patch: (url, body) => apiClient.patch(url, body).then((r) => r.data),
  delete: (url) => apiClient.delete(url).then((r) => r.data),
};
