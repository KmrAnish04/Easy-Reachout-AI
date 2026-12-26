import type { Metadata } from 'next';
import { JobDetails } from '@/components/jobs/job-details';

export const metadata: Metadata = { title: 'Job | Easy Reachout AI' };

const NOTICES = new Map([
  ['added', 'Job added'],
  ['saved', 'Changes saved'],
]);

interface JobPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}

export default async function JobPage({ params, searchParams }: JobPageProps) {
  const { id } = await params;
  const { notice } = await searchParams;
  return (
    <div className="container mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <JobDetails key={id} id={id} notice={NOTICES.get(String(notice))} />
    </div>
  );
}
