import type { Metadata } from 'next';
import { JobForm } from '@/components/jobs/job-form';

export const metadata: Metadata = { title: 'Add job | Easy Reachout AI' };

export default function AddJobPage() {
  return (
    <div className="container mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-3xl font-bold">Add job</h1>
        <p className="text-muted-foreground">Only the job title is required.</p>
      </div>
      <JobForm />
    </div>
  );
}
