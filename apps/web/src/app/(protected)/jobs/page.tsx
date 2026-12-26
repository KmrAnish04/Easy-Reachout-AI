import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PlusIcon } from 'lucide-react';
import { JobsList } from '@/components/jobs/jobs-list';
import { buttonVariants } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

export const metadata: Metadata = { title: 'Jobs | Easy Reachout AI' };

export default function JobsPage() {
  return (
    <div className="container mx-auto flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Jobs</h1>
        <Link href="/jobs/new" className={buttonVariants()}>
          <PlusIcon data-icon="inline-start" />
          Add job
        </Link>
      </div>
      {/* Next.js needs this around anything that reads the address. */}
      <Suspense fallback={<Spinner className="mx-auto my-8" />}>
        <JobsList />
      </Suspense>
    </div>
  );
}
