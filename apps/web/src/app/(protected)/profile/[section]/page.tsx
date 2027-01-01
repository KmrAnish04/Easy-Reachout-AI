import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ProfileSection } from '@easy-reachout-ai/shared';
import { PageHeading } from '@/components/profile/page-heading';
import { findSectionBySlug } from '@/components/profile/sections';
import { SimpleListPanel } from '@/components/profile/simple-list-panel';
import { SkillsPanel } from '@/components/profile/skills-panel';
import { SummaryPanel } from '@/components/profile/summary-panel';
import {
  ExperiencePanel,
  ProjectsPanel,
} from '@/components/profile/work-panels';

const PANELS: Partial<Record<ProfileSection, ComponentType>> = {
  summary: SummaryPanel,
  target_roles: () => <SimpleListPanel section="target_roles" />,
  skills: SkillsPanel,
  experience: ExperiencePanel,
  projects: ProjectsPanel,
  education: () => <SimpleListPanel section="education" />,
  certifications: () => <SimpleListPanel section="certifications" />,
  achievements: () => <SimpleListPanel section="achievements" />,
  languages: () => <SimpleListPanel section="languages" />,
};

interface SectionPageProps {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({
  params,
}: SectionPageProps): Promise<Metadata> {
  const info = findSectionBySlug((await params).section);
  return { title: `${info?.label ?? 'Profile'} | Easy Reachout AI` };
}

export default async function SectionPage({ params }: SectionPageProps) {
  const info = findSectionBySlug((await params).section);
  const Panel = info && PANELS[info.section];
  if (!Panel) notFound();
  return (
    <>
      <PageHeading title={info.label} intro={info.intro} />
      <Panel />
    </>
  );
}
