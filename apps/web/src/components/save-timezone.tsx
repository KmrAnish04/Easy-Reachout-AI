'use client';

import { useEffect } from 'react';
import { api } from '@/lib/axios';

/**
 * Tells the API the browser's timezone each time the app opens, so it follows
 * someone who moves. The API needs it to know "today" when Claude adds a job.
 */
export function SaveTimezone() {
  useEffect(() => {
    const { timeZone: timezone } = Intl.DateTimeFormat().resolvedOptions();
    // Nothing on the page needs it, so a failure waits for the next time.
    api.patch('/auth/me', { timezone }).catch(() => {});
  }, []);

  return null;
}
