import type { Metadata } from 'next';
import { PageHeading } from '@/components/profile/page-heading';
import { WorkEditor } from '@/components/profile/work-editor';

export const metadata: Metadata = { title: 'Edit job | Easy Reachout AI' };

interface EditExperiencePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditExperiencePage({
  params,
}: EditExperiencePageProps) {
  const { id } = await params;
  return (
    <>
      <PageHeading
        title="Edit job"
        back={{ href: '/profile/experience', label: 'Experience' }}
      />
      <WorkEditor key={id} section="experience" id={id} />
    </>
  );
}
