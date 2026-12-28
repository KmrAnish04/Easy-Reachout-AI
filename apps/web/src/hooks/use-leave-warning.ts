import { useEffect } from 'react';

const MESSAGE = 'Leave this page? Your changes are not saved.';

let isGuarded = false;

/**
 * For a button that leaves the page, such as Logout. Asks if there are unsaved
 * changes, and says whether to go on.
 */
export const confirmLeave = () => !isGuarded || window.confirm(MESSAGE);

/**
 * Asks before the page is left, while `isOn`. Covers closing or reloading the
 * tab, being sent to log in again, and links inside the app. Next.js has no way
 * to stop the Back button between its own pages, so that isn't covered.
 */
export function useLeaveWarning(isOn: boolean) {
  useEffect(() => {
    if (!isOn) return;
    isGuarded = true;

    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest('a[href]');
      const opensElsewhere =
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        link?.getAttribute('target') === '_blank';
      if (!link || opensElsewhere || confirmLeave()) return;
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('beforeunload', onUnload);
    // Capturing, so it runs before the link's own handler.
    document.addEventListener('click', onClick, true);
    return () => {
      isGuarded = false;
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [isOn]);
}
