/** Runtime configuration read from .env (see .env.example). */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
export const USE_MOCK_API = String(import.meta.env.VITE_USE_MOCK_API ?? 'true') === 'true';
export const APP_NAME = 'Tadbeer ERP';
