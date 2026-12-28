import axios from 'axios';

/**
 * Axios instance configured for authentication with HttpOnly cookies.
 *
 * Configuration:
 * - baseURL: Backend API URL from environment variable
 * - withCredentials: true - Enables sending/receiving cookies for authentication
 * - headers: Default JSON content type for all requests
 *
 * This instance will be enhanced with token refresh interceptors in task 13.2.
 */
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: true, // Essential: Send cookies with every request
  headers: {
    'Content-Type': 'application/json',
  },
});

// Legacy fetch-based health check function (kept for backward compatibility)
export async function fetchHealth(): Promise<{ status: string }> {
  const response = await api.get<{ status: string }>('/health');
  return response.data;
}
