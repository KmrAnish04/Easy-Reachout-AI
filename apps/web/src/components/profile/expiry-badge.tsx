import { Badge } from '@/components/ui/badge';
import { countOf, DAY_MS } from '@/lib/profile-display';
import { getToday } from '@/lib/today';

const WARN_DAYS = 60;

/** Warns when something has expired, or is about to. */
export function ExpiryBadge({ day }: { day: string | null }) {
  if (!day) return null;
  const daysLeft = Math.round(
    (Date.parse(day) - Date.parse(getToday())) / DAY_MS,
  );
  if (daysLeft < 0) return <Badge variant="secondary">Expired</Badge>;
  if (daysLeft > WARN_DAYS) return null;
  return (
    <Badge variant="warning">
      {daysLeft ? `Expires in ${countOf(daysLeft, 'day')}` : 'Expires today'}
    </Badge>
  );
}
