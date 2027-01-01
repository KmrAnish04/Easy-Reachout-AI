import type { Metadata } from 'next';
import { PageHeading } from '@/components/profile/page-heading';
import { WorkEditor } from '@/components/profile/work-editor';

export const metadata: Metadata = { title: 'Add project | Easy Reachout AI' };

export default function AddProjectPage() {
  return (
    <>
      <PageHeading
        title="Add project"
        back={{ href: '/profile/projects', label: 'Projects' }}
      />
      <WorkEditor section="projects" />
    </>
  );
}
