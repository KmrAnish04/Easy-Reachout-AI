import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import {
  privateProfileSections,
  ProfileSection,
  profileSectionSchema,
  ProfileSectionsResponse,
} from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { addDays, toDate, toDay } from '../src/jobs/job-dates';
import { PrismaService } from '../src/prisma/prisma.service';
import { ProfileReader } from '../src/profile/profile-reader';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const sections = profileSectionSchema.options;
const publicSections = sections.filter(
  (section) => !privateProfileSections.includes(section),
);
const today = toDay(new Date());

/** The profile tables that each section is read from. */
const tablesOf: Record<ProfileSection, string[]> = {
  contact: ['user_profiles'],
  links: ['user_links'],
  summary: ['user_profiles', 'user_experiences'],
  target_roles: ['user_target_roles'],
  skills: [
    'user_skills',
    'user_experience_skills',
    'user_project_skills',
    'user_experiences',
    'user_projects',
  ],
  experience: [
    'user_experiences',
    'user_experience_skills',
    'user_skills',
    'user_highlights',
  ],
  projects: [
    'user_projects',
    'user_project_skills',
    'user_skills',
    'user_highlights',
  ],
  education: ['user_educations'],
  certifications: ['user_certifications'],
  achievements: ['user_achievements'],
  languages: ['user_languages'],
  preferences: ['user_profiles'],
  work_authorization: ['user_work_authorizations'],
  screening: ['user_profiles'],
  saved_answers: ['user_saved_answers'],
  pay: ['user_private_details'],
  demographics: ['user_private_details'],
  references: ['user_references'],
};

describe('ProfileReader (e2e)', () => {
  let app: INestApplication;
  let reader: ProfileReader;
  let userId: string;
  let otherId: string;
  let cookie: string;

  // The real database, but every query that is sent can be looked at.
  const prisma = new PrismaClient({
    log: [{ emit: 'event', level: 'query' }],
  });
  let queries: string[] = [];
  prisma.$on('query', ({ query }) => queries.push(query));

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService)
        .useValue(prisma),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    reader = app.get(ProfileReader);

    await prisma.user.deleteMany({});
    const credentials = {
      email: 'reader@example.com',
      password: 'Password123',
    };
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http()
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    cookie = findCookie(login, 'accessToken');
    userId = (await prisma.user.findFirstOrThrow()).id;
    otherId = (
      await prisma.user.create({
        data: { email: 'other@example.com', passwordHash: 'x' },
      })
    ).id;
    await fillProfile();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const http = () => request(app.getHttpServer());

  /** Every section has something in it, which the tests can recognise. */
  async function fillProfile() {
    await prisma.userProfile.create({
      data: {
        userId,
        legalFirstName: 'Secret-name',
        headline: 'Secret-headline',
        cities: ['Secret-city'],
        willingToRelocate: false,
        hasNonCompete: false,
      },
    });
    await prisma.userPrivateDetails.create({
      data: {
        userId,
        expectedPay: 1234567,
        gender: 'Secret-gender',
        declinedDemographics: ['ETHNICITY'],
      },
    });
    const list = { userId };
    await prisma.userLink.create({
      data: { ...list, type: 'GITHUB', url: 'https://example.com/Secret' },
    });
    await prisma.userTargetRole.create({
      data: { ...list, title: 'Secret-role' },
    });
    await prisma.userEducation.create({
      data: { ...list, school: 'Secret-school' },
    });
    await prisma.userCertification.create({
      data: { ...list, name: 'Secret-certificate' },
    });
    await prisma.userAchievement.create({
      data: { ...list, type: 'TALK', title: 'Secret-talk' },
    });
    await prisma.userLanguage.create({
      data: { ...list, name: 'Secret-language' },
    });
    await prisma.userWorkAuthorization.create({
      data: { ...list, country: 'IN' },
    });
    await prisma.userSavedAnswer.create({
      data: { ...list, question: 'Secret-question', answer: 'Secret-answer' },
    });
    await prisma.userReference.create({
      data: { ...list, name: 'Secret-reference' },
    });

    const skill = (id: string, name: string, position: number, other = {}) =>
      prisma.userSkill.create({
        data: { ...list, id, name, position, ...other },
      });
    await skill('docker', 'Docker', 0);
    await skill('react', 'React', 1);
    await skill('sql', 'SQL', 2, { yearsOverride: 7.5 });
    await skill('unused', 'Unused', 3);
    await skill('python', 'Python', 4);

    const uses = (...skillIds: string[]) => ({
      create: skillIds.map((skillId) => ({ skillId })),
    });
    const job = (id: string, position: number, data: object) =>
      prisma.userExperience.create({
        data: {
          ...list,
          id,
          position,
          company: `${id} Ltd`,
          title: 'Developer',
          description: 'Secret-description',
          highlights: { create: { text: 'Secret-highlight' } },
          ...data,
        },
      });
    await job('now', 0, {
      startDate: toDate(addDays(today, -730)),
      isCurrent: true,
      skills: uses('docker', 'sql'),
    });
    // Ends on the day before the current job starts.
    await job('before', 1, {
      startDate: toDate(addDays(today, -1095)),
      endDate: toDate(addDays(today, -731)),
      skills: uses('react', 'docker'),
    });
    await job('intern', 2, {
      jobType: 'INTERNSHIP',
      startDate: toDate('2020-01-01'),
      endDate: toDate('2020-06-30'),
      skills: uses('python'),
    });
    await job('undated', 3, { skills: uses('react') });

    const project = (id: string, position: number, data: object) =>
      prisma.userProject.create({
        data: { ...list, id, position, name: id, ...data },
      });
    await project('site', 0, {
      startDate: toDate(addDays(today, -430)),
      endDate: toDate(addDays(today, -400)),
      skills: uses('react', 'python'),
    });
    await project('cluster', 1, { skills: uses('docker') });

    // Another user with the same skill, used in a job of their own.
    await prisma.userExperience.create({
      data: {
        userId: otherId,
        company: 'Other Ltd',
        title: 'Other',
        skills: {
          create: { skill: { create: { userId: otherId, name: 'Docker' } } },
        },
      },
    });
  }

  const owner = () => ({ userId, canReadPrivate: true });
  const agent = () => ({ userId, canReadPrivate: false });

  /** Runs it and returns the SQL it sent. */
  async function queriesOf(run: () => Promise<unknown>): Promise<string[]> {
    queries = [];
    await run();
    return queries;
  }

  const tablesIn = (sql: string[]) =>
    [...new Set(sql.join('\n').match(/"user_\w+"(?!\.)/g))]
      .map((name) => name.replaceAll('"', ''))
      .filter((name) => Object.values(tablesOf).flat().includes(name))
      .sort();

  const ids = (entries: { id: string }[] | undefined) =>
    entries?.map(({ id }) => id);

  describe('what is loaded from the database', () => {
    it.each(sections)('loads only %s when asked for it', async (section) => {
      const sent = await queriesOf(() =>
        reader.getSections(owner(), { sections: [section] }),
      );
      expect(tablesIn(sent)).toEqual([...tablesOf[section]].sort());
    });

    it('loads only the columns of the section', async () => {
      const contact = await queriesOf(() =>
        reader.getSections(owner(), { sections: ['contact'] }),
      );
      expect(contact.join()).toContain('"legal_first_name"');
      expect(contact.join()).not.toMatch(/"headline"|"cities"|"has_non_/);

      const pay = await queriesOf(() =>
        reader.getSections(owner(), { sections: ['pay'] }),
      );
      expect(pay.join()).toContain('"expected_pay"');
      expect(pay.join()).not.toContain('"gender"');
    });

    it('loads only the dates of jobs and projects for skills', async () => {
      const sent = await queriesOf(() =>
        reader.getSections(owner(), { sections: ['skills'] }),
      );
      expect(sent.join()).toContain('"start_date"');
      expect(sent.join()).not.toMatch(/"description"|"reason_for_leaving"/);
    });

    it('never loads a private section that isn’t allowed', async () => {
      const sent = await queriesOf(async () => {
        await reader.getSections(agent(), { sections });
        await reader.getOverview(agent());
      });
      expect(tablesIn(sent)).not.toContain('user_private_details');
      expect(tablesIn(sent)).not.toContain('user_references');
    });
  });

  describe('chosen sections', () => {
    it('returns those sections and no others', async () => {
      const result = await reader.getSections(owner(), {
        sections: ['languages', 'contact'],
      });
      expect(Object.keys(result.sections).sort()).toEqual([
        'contact',
        'languages',
      ]);
      expect(result.sections.contact?.legalFirstName).toBe('Secret-name');
      expect(result.notAllowed).toEqual([]);
      expect(result.unknownSkills).toEqual([]);
    });

    it('says which private sections aren’t allowed', async () => {
      const result = await reader.getSections(agent(), {
        sections: ['pay', 'contact', 'references', 'demographics'],
      });
      expect(Object.keys(result.sections)).toEqual(['contact']);
      expect(result.notAllowed).toEqual(['pay', 'references', 'demographics']);
    });

    it('adds the calculated years and the current job to the summary', async () => {
      const { sections: found } = await reader.getSections(agent(), {
        sections: ['summary'],
      });
      expect(found.summary).toEqual({
        headline: 'Secret-headline',
        summary: null,
        years: 3,
        internshipYears: 0.5,
        jobsMissingDates: ['undated'],
        currentJobs: [{ id: 'now', company: 'now Ltd', title: 'Developer' }],
      });
    });

    it('adds years and last used to each skill', async () => {
      const { sections: found } = await reader.getSections(agent(), {
        sections: ['skills'],
      });
      const [docker, react, sql, unused, python] = found.skills ?? [];

      expect(docker).toMatchObject({
        name: 'Docker',
        experienceIds: ['now', 'before'],
        projectIds: ['cluster'],
        years: 3,
        internshipYears: 0,
        jobsMissingDates: [],
        lastUsed: today,
      });
      // The project was after the job, and has no effect on the years.
      expect(react).toMatchObject({
        years: 1,
        jobsMissingDates: ['undated'],
        lastUsed: addDays(today, -400),
      });
      expect(sql).toMatchObject({ yearsOverride: 7.5, years: 7.5 });
      expect(unused).toMatchObject({
        years: null,
        internshipYears: null,
        lastUsed: null,
      });
      expect(python).toMatchObject({
        years: 0,
        internshipYears: 0.5,
        lastUsed: addDays(today, -400),
      });
    });

    it('works for a user who hasn’t filled in anything', async () => {
      const { id } = await prisma.user.create({
        data: { email: 'empty@example.com', passwordHash: 'x' },
      });
      const result = await reader.getSections(
        { userId: id, canReadPrivate: true },
        { sections },
      );
      expect(Object.keys(result.sections).sort()).toEqual([...sections].sort());
      expect(result.sections.summary).toEqual({
        headline: null,
        summary: null,
        years: null,
        internshipYears: null,
        jobsMissingDates: [],
        currentJobs: [],
      });
      expect(result.sections.skills).toEqual([]);
    });
  });

  describe('skill filter', () => {
    const filtered = (...skills: string[]) =>
      reader.getSections(agent(), {
        sections: ['experience', 'projects'],
        skills,
      });

    it('returns the jobs and projects that used any of the skills', async () => {
      const docker = await filtered('Docker');
      expect(ids(docker.sections.experience)).toEqual(['now', 'before']);
      expect(ids(docker.sections.projects)).toEqual(['cluster']);

      const both = await filtered('Python', 'Docker');
      expect(ids(both.sections.experience)).toEqual([
        'now',
        'before',
        'intern',
      ]);
      expect(ids(both.sections.projects)).toEqual(['site', 'cluster']);
    });

    it('ignores capitals, and returns whole entries', async () => {
      const { sections: found, unknownSkills } = await filtered('dOCKER');
      expect(unknownSkills).toEqual([]);
      expect(found.experience?.[1]).toMatchObject({
        id: 'before',
        description: 'Secret-description',
        skillIds: ['docker', 'react'],
        highlights: [{ text: 'Secret-highlight' }],
      });
    });

    it('names skills that aren’t in the profile, instead of just looking empty', async () => {
      const result = await filtered('Kubernetes', 'sql');
      expect(ids(result.sections.experience)).toEqual(['now']);
      expect(result.unknownSkills).toEqual(['Kubernetes']);

      const nothing = await filtered('Kubernetes');
      expect(nothing.sections).toEqual({ experience: [], projects: [] });
      expect(nothing.unknownSkills).toEqual(['Kubernetes']);

      // In the profile, but not used anywhere.
      const unused = await filtered('Unused');
      expect(unused.sections).toEqual({ experience: [], projects: [] });
      expect(unused.unknownSkills).toEqual([]);
    });

    it('limits nothing else', async () => {
      const result = await reader.getSections(agent(), {
        sections: ['summary', 'skills'],
        skills: ['React'],
      });
      expect(result.sections.summary?.years).toBe(3);
      expect(result.sections.skills).toHaveLength(5);
    });
  });

  describe('overview', () => {
    it('counts entries and names what is missing in each section', async () => {
      const { sections: found, notAllowed } = await reader.getOverview(owner());
      expect(notAllowed).toEqual([]);
      expect(found.map(({ section }) => section)).toEqual(sections);

      const of = (name: ProfileSection) =>
        found.find(({ section }) => section === name);
      expect(of('experience')).toEqual({ section: 'experience', entries: 4 });
      expect(of('skills')).toEqual({ section: 'skills', entries: 5 });
      expect(of('references')).toEqual({ section: 'references', entries: 1 });
      expect(of('summary')).toEqual({
        section: 'summary',
        answered: 1,
        missing: ['summary'],
      });
      expect(of('screening')).toMatchObject({ answered: 1 });
      expect(of('preferences')).toMatchObject({ answered: 2 });
      expect(of('demographics')).toMatchObject({ answered: 2 });
    });

    it('has no answers in it', async () => {
      const overview = JSON.stringify(await reader.getOverview(owner()));
      expect(overview).not.toMatch(/secret|1234567/i);
    });

    it('leaves out the private sections, and says so', async () => {
      const { sections: found, notAllowed } = await reader.getOverview(agent());
      expect(found.map(({ section }) => section)).toEqual(publicSections);
      expect(notAllowed).toEqual(privateProfileSections);
    });
  });

  describe('HTTP', () => {
    const get = (path: string) => http().get(path).set('Cookie', cookie);

    it('requires a signed-in user', async () => {
      await http().get('/profile').expect(401);
      await http().get('/profile/sections?sections=contact').expect(401);
    });

    it('shows users their own overview, with the private sections', async () => {
      const { body } = await get('/profile').expect(200);
      expect(body).toEqual(await reader.getOverview(owner()));
      expect(body.notAllowed).toEqual([]);
    });

    it('returns the chosen sections, also private ones', async () => {
      const { body }: { body: ProfileSectionsResponse } = await get(
        '/profile/sections?sections=pay,experience,pay&skills=docker&skills=C%2C%20C%2B%2B',
      ).expect(200);
      expect(Object.keys(body.sections)).toEqual(['pay', 'experience']);
      expect(body.sections.pay?.expectedPay).toBe(1234567);
      expect(ids(body.sections.experience)).toEqual(['now', 'before']);
      expect(body.unknownSkills).toEqual(['C, C++']);
    });

    it.each([
      '',
      '?sections=',
      '?sections=everything',
      '?sections=contact&userId=x',
      '?sections=experience&skills=',
    ])('refuses %j', async (query) => {
      await get(`/profile/sections${query}`).expect(400);
    });
  });
});
