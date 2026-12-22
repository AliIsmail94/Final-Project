import axios from 'axios';

// The one place that talks to the back end (parkvision-api).
// Set REACT_APP_API_URL to point at another server; the default is the local API.
export const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000/api';
export const SESSION_KEY = 'parkvision_admin';

const api = axios.create({ baseURL: API_URL, timeout: 10000 });

// Every request carries the admin's token (kept in sessionStorage by AuthContext).
api.interceptors.request.use((config) => {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (session && session.token) config.headers.Authorization = `Bearer ${session.token}`;
  } catch {
    // no stored session
  }
  return config;
});

// An expired or invalid token sends the admin back to the log in page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = (error.config && error.config.url) || '';
    if (error.response && error.response.status === 401 && !url.includes('/auth/login')) {
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
      window.location.hash = '#/login';
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

// The text the server sent for an error ({ error, message }), or a fallback.
export const errorMessage = (error) =>
  (error.response && error.response.data && error.response.data.message) ||
  (error.request ? 'Cannot reach the server. Check that the API is running.' : 'Something went wrong.');

export default api;
