import { Injectable } from '@nestjs/common';
import {
  privateProfileSections,
  ProfileContent,
  ProfileEntry,
  ProfileFacts,
  ProfileListSection,
  profileEntryFields,
  ProfileOverview,
  ProfileSection,
  profileSectionSchema,
  ProfileSectionOverview,
  ProfileSectionsResponse,
  ProfileSkill,
  ProfileSummary,
  ReadProfileSectionsInput,
  SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import { todayIn, toDay } from '../jobs/job-dates';
import { calculateYears, findLastUsed, isOngoing } from './experience-years';
import { ProfileFactsService } from './profile-facts.service';
import { ProfileListsService } from './profile-lists.service';
import { ProfileReaderRepository } from './profile-reader.repository';
import { findUnanswered } from './unanswered';

/** Who is asking. It comes from the login or token, never from the input. */
export interface ProfileCaller {
  userId: string;
  canReadPrivate: boolean;
}

/**
 * The one way to read a profile, for the web app and for agents. A section that
 * wasn't asked for, or that the caller isn't allowed, is never loaded.
 */
@Injectable()
export class ProfileReader {
  constructor(
    private readonly facts: ProfileFactsService,
    private readonly lists: ProfileListsService,
    private readonly repository: ProfileReaderRepository,
  ) {}

  private readonly readFacts: {
    [S in keyof ProfileFacts]: (userId: string) => Promise<ProfileFacts[S]>;
  } = {
    contact: (userId) => this.facts.getContact(userId),
    summary: (userId) => this.facts.getSummary(userId),
    preferences: (userId) => this.facts.getPreferences(userId),
    screening: (userId) => this.facts.getScreening(userId),
    pay: (userId) => this.facts.getPay(userId),
    demographics: (userId) => this.facts.getDemographics(userId),
  };

  private readonly read: {
    [S in ProfileSection]: (
      userId: string,
      /** Limits jobs and projects to where one of these skills was used. */
      skillIds?: string[],
    ) => Promise<ProfileContent[S]>;
  } = {
    ...this.readFacts,
    summary: (userId) => this.readSummary(userId),
    skills: (userId) => this.readSkills(userId),
    experience: (...args) => this.readUsing('experience', ...args),
    projects: (...args) => this.readUsing('projects', ...args),
    links: (userId) => this.lists.list('links', userId),
    target_roles: (userId) => this.lists.list('target_roles', userId),
    education: (userId) => this.lists.list('education', userId),
    certifications: (userId) => this.lists.list('certifications', userId),
    achievements: (userId) => this.lists.list('achievements', userId),
    languages: (userId) => this.lists.list('languages', userId),
    work_authorization: (userId) =>
      this.lists.list('work_authorization', userId),
    saved_answers: (userId) => this.lists.list('saved_answers', userId),
    references: (userId) => this.lists.list('references', userId),
  };

  /** What is filled in and what is missing, without any of the answers. */
  async getOverview(caller: ProfileCaller): Promise<ProfileOverview> {
    const { allowed, notAllowed } = checkAccess(
      caller,
      profileSectionSchema.options,
    );
    const sections = await Promise.all(
      allowed.map(async (section): Promise<ProfileSectionOverview> =>
        isList(section)
          ? { section, entries: await this.lists.count(section, caller.userId) }
          : {
              section,
              ...findUnanswered(await this.readFacts[section](caller.userId)),
            },
      ),
    );
    return { sections, notAllowed };
  }

  async getSections(
    caller: ProfileCaller,
    { sections, skills }: ReadProfileSectionsInput,
  ): Promise<ProfileSectionsResponse> {
    const { userId } = caller;
    const { allowed, notAllowed } = checkAccess(caller, sections);
    const found = skills && (await this.repository.findSkills(userId, skills));
    const skillIds = found?.map(({ id }) => id);

    const contents = await Promise.all(
      allowed.map(async (section) => [
        section,
        await this.read[section](userId, skillIds),
      ]),
    );
    const known = new Set(found?.map(({ name }) => name.toLowerCase()));
    return {
      sections: Object.fromEntries(contents) as Partial<ProfileContent>,
      notAllowed,
      unknownSkills: (skills ?? []).filter(
        (name) => !known.has(name.toLowerCase()),
      ),
    };
  }

  private async readSummary(userId: string): Promise<ProfileSummary> {
    const today = todayIn(null);
    const [facts, jobs] = await Promise.all([
      this.facts.getSummary(userId),
      this.readJobPeriods(userId),
    ]);
    return {
      ...facts,
      ...calculateYears(jobs, today),
      currentJobs: jobs
        .filter((job) => isOngoing(job, today))
        .map(({ id, company, title }) => ({ id, company, title })),
    };
  }

  private async readSkills(userId: string): Promise<ProfileSkill[]> {
    const today = todayIn(null);
    const [skills, jobs, projects] = await Promise.all([
      this.lists.list('skills', userId),
      this.readJobPeriods(userId),
      this.readProjectPeriods(userId),
    ]);
    return skills.map((skill) => {
      const usedInJobs = jobs.filter(({ id }) =>
        skill.experienceIds.includes(id),
      );
      const usedInProjects = projects.filter(({ id }) =>
        skill.projectIds.includes(id),
      );
      const calculated = calculateYears(usedInJobs, today);
      return {
        ...skill,
        ...calculated,
        years: skill.yearsOverride ?? calculated.years,
        lastUsed: findLastUsed([...usedInJobs, ...usedInProjects], today),
      };
    });
  }

  private readUsing<S extends SectionWithHighlights>(
    section: S,
    userId: string,
    skillIds?: string[],
  ): Promise<ProfileEntry[S][]> {
    return skillIds
      ? this.lists.listUsing(section, userId, skillIds)
      : this.lists.list(section, userId);
  }

  private async readJobPeriods(userId: string) {
    return (await this.repository.findJobPeriods(userId)).map(withDays);
  }

  private async readProjectPeriods(userId: string) {
    return (await this.repository.findProjectPeriods(userId)).map(withDays);
  }
}

function isList(section: ProfileSection): section is ProfileListSection {
  return section in profileEntryFields;
}

function checkAccess(
  { canReadPrivate }: ProfileCaller,
  sections: ProfileSection[],
): { allowed: ProfileSection[]; notAllowed: ProfileSection[] } {
  const isAllowed = (section: ProfileSection) =>
    canReadPrivate || !privateProfileSections.includes(section);
  return {
    allowed: sections.filter(isAllowed),
    notAllowed: sections.filter((section) => !isAllowed(section)),
  };
}

function withDays<T extends { startDate: Date | null; endDate: Date | null }>(
  row: T,
) {
  return {
    ...row,
    startDate: row.startDate && toDay(row.startDate),
    endDate: row.endDate && toDay(row.endDate),
  };
}
