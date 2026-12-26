import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '@/lib/api-error';

/**
 * Loads data now and whenever `load` changes, so wrap it in `useCallback`. The
 * old data stays until the new data is here, and a late answer to an old
 * request is dropped.
 */
export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setIsLoading(true);
    load(signal)
      .then(
        (loaded) => {
          if (signal.aborted) return;
          setData(loaded);
          setError('');
        },
        (err: unknown) => {
          if (!signal.aborted) setError(getErrorMessage(err));
        },
      )
      .finally(() => {
        if (!signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, error, isLoading, reload, setData };
}
