import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { redirectToLogin } from './redirect';

// `_retry` is ours: it marks a request that has already been retried.
type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

// Create axios instance with base configuration
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: true, // Essential: Send cookies with every request
});

// A 401 from these is the answer itself, not an expired access token.
const NEVER_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh'];

let refreshing: Promise<unknown> | null = null;

/** Renews the access token. Requests that fail together share one call. */
const refreshSession = () => {
  refreshing ??= api.post('/auth/refresh').finally(() => {
    refreshing = null;
  });
  return refreshing;
};

// Response interceptor for token refresh
api.interceptors.response.use(
  (response) => response, // Pass through successful responses
  async (error: AxiosError) => {
    const request = error.config as RetriableRequest | undefined;

    if (
      error.response?.status !== 401 ||
      !request ||
      request._retry ||
      NEVER_REFRESH.some((endpoint) => request.url?.includes(endpoint))
    ) {
      return Promise.reject(error);
    }
    request._retry = true;

    try {
      await refreshSession();
    } catch (refreshError) {
      // The session is over. /auth/me asks who is signed in on every page,
      // public ones too, so there "nobody" is a normal answer: ProtectedRoute
      // redirects where it's needed.
      if (!request.url?.includes('/auth/me')) redirectToLogin();
      return Promise.reject(refreshError);
    }

    // Retry with the new token (in cookie)
    return api(request);
  },
);
