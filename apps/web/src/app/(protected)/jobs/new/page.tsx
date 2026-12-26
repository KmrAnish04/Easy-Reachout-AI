import type { Metadata } from 'next';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const metadata: Metadata = { title: 'Add job | Easy Reachout AI' };

// A placeholder, so the sidebar link works until the form is built
// (job-tracker step 5).
export default function AddJobPage() {
  return (
    <div className="container mx-auto flex flex-col gap-4 p-4">
      <h1 className="text-3xl font-bold">Add job</h1>
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>The form to add a job will be here.</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
