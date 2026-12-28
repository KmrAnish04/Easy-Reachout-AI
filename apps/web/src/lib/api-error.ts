import { isAxiosError } from 'axios';

/** What to tell the user when an API call fails. */
export function getErrorMessage(error: unknown): string {
  if (!isAxiosError<{ message?: string | string[] }>(error)) {
    return 'Something went wrong. Please try again.';
  }
  if (!error.response) return 'Network error. Please check your connection.';

  // The API explains its own errors, except when it broke down (500).
  const message = error.response.data?.message;
  if (error.response.status === 500 || !message?.length) {
    return 'Something went wrong. Please try again.';
  }
  return Array.isArray(message) ? message.join('. ') : message;
}
