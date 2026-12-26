import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/lib/api-error';

/**
 * Loads data now and whenever `load` changes, so wrap it in `useCallback`. The
 * old data stays until the new data is here, and a late answer to an old
 * request is dropped.
 */
export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setLoaded] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const isPending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setIsLoading(true);
    isPending.current = true;
    load(signal)
      .then(
        (loaded) => {
          if (signal.aborted) return;
          setLoaded(loaded);
          setError('');
        },
        (err: unknown) => {
          if (!signal.aborted) setError(getErrorMessage(err));
        },
      )
      .finally(() => {
        if (signal.aborted) return;
        isPending.current = false;
        setIsLoading(false);
      });
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  /** Shows a change that was just saved. */
  const setData = useCallback(
    (change: (latest: T | null) => T | null) => {
      setLoaded(change);
      // An answer still on its way may be from before the change.
      if (isPending.current) reload();
    },
    [reload],
  );

  return { data, error, isLoading, reload, setData };
}
