'use client';

import type {
  ProfileEntry,
  ProfileHighlight,
  ProfileSkill,
} from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from '@/lib/job-display';
import {
  describePeriod,
  describeYears,
  joinParts,
  yearsOf,
} from '@/lib/profile-display';
import { EntryList } from './entry-list';
import { EntryText } from './entry-text';
import { LoadState } from './load-state';
import { useSections } from './use-sections';

export function ExperiencePanel() {
  const { data, error, reload, refresh } = useSections(
    'summary',
    'experience',
    'skills',
  );
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { years, internshipYears, jobsMissingDates } = data.summary;
  const missing = jobsMissingDates.length;
  return (
    <>
      {data.experience.length > 0 && (
        <Card role="region" aria-label="Years of experience">
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xl font-semibold">
                {years === null ? 'Not known' : describeYears(years)}
              </p>
              <p className="text-muted-foreground">
                {missing > 0
                  ? `${years === null ? 'in total' : 'in total, but too low'}: ${missing === 1 ? 'one job has' : `${missing} jobs have`} a date missing`
                  : 'in total, overlaps counted once'}
              </p>
            </div>
            {internshipYears !== null && internshipYears > 0 && (
              <div>
                <p className="text-xl font-semibold">
                  {describeYears(internshipYears)}
                </p>
                <p className="text-muted-foreground">in internships</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <EntryList
        section="experience"
        title="Your jobs"
        description="The newest first works best on a resume."
        addLabel="Add job"
        empty={{
          title: 'No jobs yet',
          description: 'Add your current or last one. Internships count too.',
        }}
        entries={data.experience}
        error={error}
        refresh={refresh}
        path="/profile/experience"
        nameOf={({ title, company }) => `${title} at ${company}`}
        deleteNote="Its highlights are deleted too. Your skills stay, but the years from this job no longer count."
        renderEntry={(job) => (
          <JobEntry
            job={job}
            skills={data.skills}
            isMissingDate={jobsMissingDates.includes(job.id)}
          />
        )}
      />
    </>
  );
}

function JobEntry({
  job,
  skills,
  isMissingDate,
}: {
  job: ProfileEntry['experience'];
  skills: ProfileSkill[];
  isMissingDate: boolean;
}) {
  const years = yearsOf(job);
  return (
    <EntryText
      title={job.title}
      badges={
        <>
          {job.isCurrent && <Badge variant="secondary">Current</Badge>}
          {isMissingDate && (
            <Badge variant="warning">
              {job.startDate ? 'End date missing' : 'Start date missing'}
            </Badge>
          )}
        </>
      }
      lines={[
        joinParts(
          [
            job.company,
            joinParts([
              job.jobType && JOB_TYPE_LABELS[job.jobType],
              job.workMode && WORK_MODE_LABELS[job.workMode],
              job.location,
            ]),
          ],
          '. ',
        ),
        joinParts([describePeriod(job), years ? describeYears(years) : null]),
      ]}
    >
      <Highlights highlights={job.highlights} />
      <SkillBadges ids={job.skillIds} skills={skills} />
    </EntryText>
  );
}

export function ProjectsPanel() {
  const { data, error, reload, refresh } = useSections('projects', 'skills');
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return (
    <EntryList
      section="projects"
      title="Your projects"
      description="Skills used here count as proof, but only jobs add years."
      addLabel="Add project"
      empty={{
        title: 'No projects yet',
        description: 'Side projects are good proof of a skill.',
      }}
      entries={data.projects}
      error={error}
      refresh={refresh}
      path="/profile/projects"
      nameOf={({ name }) => name}
      deleteNote="Its highlights are deleted too. Your skills stay."
      renderEntry={(project) => (
        <EntryText
          title={project.name}
          badges={
            project.isCurrent && <Badge variant="secondary">Current</Badge>
          }
          lines={[joinParts([project.role, describePeriod(project)], '. ')]}
        >
          {project.description && (
            <p className="whitespace-pre-line">{project.description}</p>
          )}
          <Highlights highlights={project.highlights} />
          <SkillBadges ids={project.skillIds} skills={data.skills} />
        </EntryText>
      )}
    />
  );
}

function Highlights({ highlights }: { highlights: ProfileHighlight[] }) {
  if (!highlights.length) return null;
  return (
    <ul className="mt-1 flex list-disc flex-col gap-1 pl-4.5">
      {highlights.map(({ id, text }) => (
        <li key={id}>{text}</li>
      ))}
    </ul>
  );
}

function SkillBadges({
  ids,
  skills,
}: {
  ids: string[];
  skills: ProfileSkill[];
}) {
  const used = skills.filter(({ id }) => ids.includes(id));
  if (!used.length) return null;
  return (
    <ul aria-label="Skills" className="mt-1 flex flex-wrap gap-1.5">
      {used.map(({ id, name }) => (
        <li key={id} className="max-w-full">
          <Badge variant="secondary" className="max-w-full">
            <span className="truncate">{name}</span>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
