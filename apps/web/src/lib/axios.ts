import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { redirectToLogin } from './redirect';

// `_retry` is ours: it marks a request that has already been retried.
type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

// Create axios instance with base configuration
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: true, // Essential: Send cookies with every request
});

// Track refresh attempts to prevent infinite loops
let isRefreshing = false;
let refreshQueue: Array<() => void> = [];

// Response interceptor for token refresh
api.interceptors.response.use(
  (response) => response, // Pass through successful responses
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequest;

    // Only handle 401 errors from non-refresh endpoints
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      // A rejected refresh means the session is over. Without this, it would
      // wait in the queue behind itself and no request would ever finish.
      if (originalRequest.url?.includes('/auth/refresh')) {
        redirectToLogin();
        return Promise.reject(error);
      }

      // Don't try to refresh for auth endpoints - let errors propagate naturally
      // /auth/login - wrong credentials should show error, not trigger refresh
      // /auth/register - validation errors should show, not trigger refresh
      // /auth/me - initial check to see if user is logged in
      const authEndpoints = ['/auth/login', '/auth/register', '/auth/me'];
      const isAuthEndpoint = authEndpoints.some((endpoint) =>
        originalRequest.url?.includes(endpoint),
      );

      if (isAuthEndpoint) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Another request is already refreshing, queue this one
        return new Promise((resolve) => {
          refreshQueue.push(() => {
            resolve(api(originalRequest));
          });
        });
      }

      isRefreshing = true;

      try {
        // Attempt to refresh access token
        await api.post('/auth/refresh');

        // Refresh successful, process queued requests
        refreshQueue.forEach((callback) => callback());
        refreshQueue = [];

        // Retry original request with new token (in cookie)
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, clear queue and redirect to login
        refreshQueue = [];
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
