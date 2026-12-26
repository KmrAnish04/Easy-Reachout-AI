import type { Metadata } from 'next';
import { AiSettingsPanel } from '@/components/ai-settings/ai-settings-panel';

export const metadata: Metadata = { title: 'AI settings | Easy Reachout AI' };

export default function AiSettingsPage() {
  return (
    <main className="container mx-auto max-w-3xl space-y-4 p-4">
      <div>
        <h1 className="text-3xl font-bold">AI settings</h1>
        <p className="text-muted-foreground">
          Choose which AI does the work, and who pays for it.
        </p>
      </div>
      <AiSettingsPanel />
    </main>
  );
}
