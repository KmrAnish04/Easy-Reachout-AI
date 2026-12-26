import type { Metadata } from 'next';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const metadata: Metadata = { title: 'Jobs | Easy Reachout AI' };

// A placeholder until the jobs list is built (job-tracker step 6).
export default function JobsPage() {
  return (
    <div className="container mx-auto flex flex-col gap-4 p-4">
      <h1 className="text-3xl font-bold">Jobs</h1>
      <Card>
        <CardHeader>
          <CardTitle>No jobs yet</CardTitle>
          <CardDescription>The jobs you add will show here.</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
