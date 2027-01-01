import type { Metadata } from 'next';
import { PageHeading } from '@/components/profile/page-heading';
import { WorkEditor } from '@/components/profile/work-editor';

export const metadata: Metadata = { title: 'Add job | Easy Reachout AI' };

export default function AddExperiencePage() {
  return (
    <>
      <PageHeading
        title="Add job"
        back={{ href: '/profile/experience', label: 'Experience' }}
      />
      <WorkEditor section="experience" />
    </>
  );
}
