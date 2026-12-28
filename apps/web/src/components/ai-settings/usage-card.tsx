import type { AiUsage } from '@easy-reachout-ai/shared';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from '@/components/ui/progress';

const MICRO_USD = 1_000_000;

/** What the user's calls on the app's keys cost this month. */
export function UsageCard({ usage }: { usage: AiUsage }) {
  const { period, spentMicroUsd, budgetMicroUsd, requestCount } = usage;
  const isUsedUp = spentMicroUsd >= budgetMicroUsd;
  const percent = isUsedUp ? 100 : (spentMicroUsd / budgetMicroUsd) * 100;
  const amount = `${formatUsd(spentMicroUsd)} of ${formatUsd(budgetMicroUsd)}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>This month&apos;s usage</CardTitle>
        <CardDescription>
          What you&apos;ve used of the app&apos;s AI. Calls on your own keys
          don&apos;t count.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Progress value={percent} getAriaValueText={() => amount}>
          <ProgressLabel>Spent</ProgressLabel>
          <ProgressValue>{() => amount}</ProgressValue>
        </Progress>
        <p className="text-sm text-muted-foreground">
          {requestCount} {requestCount === 1 ? 'request' : 'requests'}. Resets
          on {resetDate(period)} (UTC).
        </p>
        {isUsedUp && (
          <p className="text-sm text-destructive">
            You&apos;ve used up this month&apos;s budget. Use your own key to
            keep going.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function formatUsd(microUsd: number): string {
  // One small call costs far less than a cent, but isn't nothing.
  if (microUsd > 0 && microUsd < MICRO_USD / 100) return 'less than $0.01';
  return `$${(microUsd / MICRO_USD).toFixed(2)}`;
}

/** The first day of the month after `period` (YYYY-MM). */
function resetDate(period: string): string {
  const [year, month] = period.split('-').map(Number);
  // Months count from 0 here, so `month` is already the next one.
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
