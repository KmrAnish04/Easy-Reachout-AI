import type { Metadata } from 'next';
import { PageHeading } from '@/components/profile/page-heading';
import { WorkEditor } from '@/components/profile/work-editor';

export const metadata: Metadata = { title: 'Edit project | Easy Reachout AI' };

interface EditProjectPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProjectPage({
  params,
}: EditProjectPageProps) {
  const { id } = await params;
  return (
    <>
      <PageHeading
        title="Edit project"
        back={{ href: '/profile/projects', label: 'Projects' }}
      />
      <WorkEditor key={id} section="projects" id={id} />
    </>
  );
}
