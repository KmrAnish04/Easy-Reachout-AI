import { useEffect } from 'react';

const MESSAGE = 'Leave this page? Your changes are not saved.';

/**
 * Asks before the page is left, while `isOn`. Covers closing or reloading the
 * tab, being sent to log in again, and links inside the app. Next.js has no way
 * to stop the Back button between its own pages, so that isn't covered.
 */
export function useLeaveWarning(isOn: boolean) {
  useEffect(() => {
    if (!isOn) return;

    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest('a[href]');
      const opensElsewhere =
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        link?.getAttribute('target') === '_blank';
      if (!link || opensElsewhere || window.confirm(MESSAGE)) return;
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('beforeunload', onUnload);
    // Capturing, so it runs before the link's own handler.
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [isOn]);
}
