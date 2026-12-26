import type { Metadata } from 'next';
import { EditJob } from '@/components/jobs/edit-job';

export const metadata: Metadata = { title: 'Edit job | Easy Reachout AI' };

interface EditJobPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ added?: string }>;
}

export default async function EditJobPage({
  params,
  searchParams,
}: EditJobPageProps) {
  const { id } = await params;
  const { added } = await searchParams;
  return (
    <div className="container mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-3xl font-bold">Edit job</h1>
      <EditJob key={id} id={id} wasAdded={added !== undefined} />
    </div>
  );
}
