import type { Metadata } from 'next';
import { ActivityCard } from '@/components/access-tokens/activity-card';
import { TokensPanel } from '@/components/access-tokens/tokens-panel';

export const metadata: Metadata = { title: 'Access tokens | Easy Reachout AI' };

export default function AccessTokensPage() {
  return (
    <div className="container mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-3xl font-bold">Access tokens</h1>
        <p className="text-muted-foreground">
          Let Claude find, add and update your jobs. It can&apos;t delete them.
        </p>
      </div>
      <TokensPanel />
      <ActivityCard />
    </div>
  );
}
