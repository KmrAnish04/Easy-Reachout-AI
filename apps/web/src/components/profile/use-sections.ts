import { useCallback } from 'react';
import type { ProfileSection } from '@easy-reachout-ai/shared';
import { useRequest } from '@/hooks/use-request';
import { getProfileSections } from '@/lib/profile-api';
import { useOverview } from './overview-context';

/**
 * Loads sections of the profile. Years and links between entries are worked out
 * by the API, so `refresh` loads them again after a change.
 */
export function useSections<S extends ProfileSection>(...names: S[]) {
  const key = names.join(',');
  const load = useCallback(
    (signal?: AbortSignal) => getProfileSections(key.split(',') as S[], signal),
    [key],
  );
  const { data, error, reload, setData } = useRequest(load);
  const { reload: reloadOverview } = useOverview();

  /** Never fails: the change itself was saved, and `error` says the rest. */
  const refresh = useCallback(async () => {
    reloadOverview();
    try {
      const fresh = await load();
      setData(() => fresh);
    } catch {
      reload();
    }
  }, [load, reload, reloadOverview, setData]);

  return { data, error, reload, refresh };
}
