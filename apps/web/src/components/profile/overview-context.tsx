'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { ProfileOverview } from '@easy-reachout-ai/shared';
import { useRequest } from '@/hooks/use-request';
import { getProfileOverview } from '@/lib/profile-api';

interface OverviewState {
  overview: ProfileOverview | null;
  error: string;
  /** Call it after a change, so the counts stay right. */
  reload: () => void;
}

const OverviewContext = createContext<OverviewState>({
  overview: null,
  error: '',
  reload: () => undefined,
});

/** Shares one overview between the section menu and the overview page. */
export function OverviewProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useRequest(getProfileOverview);
  return (
    <OverviewContext.Provider value={{ overview: data, error, reload }}>
      {children}
    </OverviewContext.Provider>
  );
}

export const useOverview = () => useContext(OverviewContext);
