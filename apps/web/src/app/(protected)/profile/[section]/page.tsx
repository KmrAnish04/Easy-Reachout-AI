import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ProfileSection } from '@easy-reachout-ai/shared';
import { DemographicsPanel } from '@/components/profile/demographics-panel';
import { FactsPanel } from '@/components/profile/facts-form';
import { PageHeading } from '@/components/profile/page-heading';
import { PrivateNote } from '@/components/profile/private-note';
import { ScreeningPanel } from '@/components/profile/screening-panel';
import { findSectionBySlug } from '@/components/profile/sections';
import { SimpleListPanel } from '@/components/profile/simple-list-panel';
import { SkillsPanel } from '@/components/profile/skills-panel';
import { SummaryPanel } from '@/components/profile/summary-panel';
import {
  ExperiencePanel,
  ProjectsPanel,
} from '@/components/profile/work-panels';

const PANELS: Record<ProfileSection, ComponentType> = {
  summary: SummaryPanel,
  target_roles: () => <SimpleListPanel section="target_roles" />,
  skills: SkillsPanel,
  experience: ExperiencePanel,
  projects: ProjectsPanel,
  education: () => <SimpleListPanel section="education" />,
  certifications: () => <SimpleListPanel section="certifications" />,
  achievements: () => <SimpleListPanel section="achievements" />,
  languages: () => <SimpleListPanel section="languages" />,
  contact: () => <FactsPanel section="contact" />,
  links: () => <SimpleListPanel section="links" />,
  preferences: () => <FactsPanel section="preferences" />,
  work_authorization: () => <SimpleListPanel section="work_authorization" />,
  screening: ScreeningPanel,
  saved_answers: () => <SimpleListPanel section="saved_answers" />,
  pay: () => <FactsPanel section="pay" />,
  demographics: DemographicsPanel,
  references: () => <SimpleListPanel section="references" />,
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
  if (!info) notFound();
  const Panel = PANELS[info.section];
  return (
    <>
      <PageHeading title={info.label} intro={info.intro} />
      {info.group === 'private' && <PrivateNote />}
      <Panel />
    </>
  );
}
