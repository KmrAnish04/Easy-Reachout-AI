import { Prisma } from '@prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Profile tables (e2e)', () => {
  const prisma = new PrismaService();
  let userId: string;

  beforeAll(() => prisma.onModuleInit());
  afterAll(() => prisma.onModuleDestroy());

  const addUser = (email: string) =>
    prisma.user.create({ data: { email, passwordHash: 'hash' } });

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    userId = (await addUser('profile@example.com')).id;
  });

  const addSkill = (name: string, owner = userId) =>
    prisma.userSkill.create({ data: { userId: owner, name } });

  type JobFields = Partial<Prisma.UserExperienceUncheckedCreateInput>;
  const addJob = (fields: JobFields = {}) =>
    prisma.userExperience.create({
      data: { userId, company: 'Acme', title: 'Developer', ...fields },
    });

  type ProjectFields = Partial<Prisma.UserProjectUncheckedCreateInput>;
  const addProject = (fields: ProjectFields = {}) =>
    prisma.userProject.create({ data: { userId, name: 'Tracker', ...fields } });

  /** Puts at least one row in every profile table. */
  const fillProfile = async (owner: string) => {
    const skill = await addSkill('TypeScript', owner);
    const uses = {
      skills: { create: { skillId: skill.id } },
      highlights: { create: { text: 'Cut response time to 120 ms' } },
    };
    await prisma.user.update({
      where: { id: owner },
      data: {
        profile: { create: { legalFirstName: 'Asha' } },
        privateDetails: { create: { expectedPay: 1_800_000 } },
        links: { create: { type: 'GITHUB', url: 'https://github.com/asha' } },
        targetRoles: { create: { title: 'Backend Engineer' } },
        experiences: { create: { company: 'Acme', title: 'Dev', ...uses } },
        projects: { create: { name: 'Tracker', ...uses } },
        educations: { create: { school: 'GNA University' } },
        certifications: { create: { name: 'CKA' } },
        achievements: { create: { type: 'TALK', title: 'Queues' } },
        languages: { create: { name: 'Hindi' } },
        workAuthorizations: { create: { country: 'IN' } },
        savedAnswers: { create: { question: 'Why?', answer: 'Growth' } },
        references: { create: { name: 'Ravi' } },
      },
    });
  };

  // Asks the database for the tables, so a new one can't be forgotten here.
  const countRows = async () => {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
      SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = 'public' AND starts_with(table_name, 'user_')
        AND table_name NOT IN ('user_ai_settings', 'user_model_choices')`;
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
      const [row] = await prisma.$queryRawUnsafe<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM "${name}"`,
      );
      counts[name] = row.count;
    }
    return counts;
  };

  it('deletes the whole profile with the user, and no other profile', async () => {
    const other = await addUser('other@example.com');
    await fillProfile(other.id);
    const oneProfile = await countRows();
    expect(Object.keys(oneProfile)).toHaveLength(17);
    expect(Object.values(oneProfile)).not.toContain(0);

    await fillProfile(userId);
    await prisma.user.delete({ where: { id: userId } });

    expect(await countRows()).toEqual(oneProfile);
  });

  it('leaves everything unanswered in a new profile', async () => {
    const profile = await prisma.userProfile.create({ data: { userId } });
    const details = await prisma.userPrivateDetails.create({
      data: { userId },
    });

    const answers = Object.entries({ ...profile, ...details })
      .filter(([key]) => !['userId', 'createdAt', 'updatedAt'].includes(key))
      .map(([, value]) => value);
    expect(answers.length).toBeGreaterThan(0);
    for (const value of answers) {
      expect(value === null || (value as unknown[]).length === 0).toBe(true);
    }
  });

  describe('skills', () => {
    it('refuses the same name in other capitals', async () => {
      await addSkill('TypeScript');

      await expect(addSkill('typescript')).rejects.toThrow('Unique constraint');
    });

    it('lets two users have the same skill', async () => {
      const other = await addUser('other@example.com');
      await addSkill('TypeScript');

      await expect(addSkill('TypeScript', other.id)).resolves.toBeDefined();
    });

    it('keeps the job when its skill is deleted, and the other way round', async () => {
      const [kept, deleted] = [await addSkill('Go'), await addSkill('PHP')];
      const job = await addJob({
        skills: { create: [{ skillId: kept.id }, { skillId: deleted.id }] },
      });

      await prisma.userSkill.delete({ where: { id: deleted.id } });
      expect(
        await prisma.userExperienceSkill.findMany({
          where: { experienceId: job.id },
        }),
      ).toEqual([{ experienceId: job.id, skillId: kept.id }]);

      await prisma.userExperience.delete({ where: { id: job.id } });
      expect(await prisma.userSkill.count()).toBe(1);
      expect(await prisma.userExperienceSkill.count()).toBe(0);
    });
  });

  it('refuses a second language or country entry for the same one', async () => {
    await fillProfile(userId);

    await expect(
      prisma.userLanguage.create({ data: { userId, name: 'hindi' } }),
    ).rejects.toThrow('Unique constraint');
    await expect(
      prisma.userWorkAuthorization.create({ data: { userId, country: 'IN' } }),
    ).rejects.toThrow('Unique constraint');
  });

  describe('dates', () => {
    const [early, late] = [new Date('2024-03-01'), new Date('2025-06-01')];

    const addEducation = (startDate?: Date, endDate?: Date) =>
      prisma.userEducation.create({
        data: { userId, school: 'GNA University', startDate, endDate },
      });
    const addCertification = (issuedDate?: Date, expiryDate?: Date) =>
      prisma.userCertification.create({
        data: { userId, name: 'CKA', issuedDate, expiryDate },
      });

    type AddEntry = (start?: Date, end?: Date) => Promise<unknown>;
    const lists: [string, AddEntry][] = [
      [
        'user_experiences',
        (startDate, endDate) => addJob({ startDate, endDate }),
      ],
      [
        'user_projects',
        (startDate, endDate) => addProject({ startDate, endDate }),
      ],
      ['user_educations', addEducation],
      ['user_certifications', addCertification],
    ];

    it.each(lists)('%s: the end cannot be before the start', async (t, add) => {
      await expect(add(late, early)).rejects.toThrow(`${t}_dates_check`);
    });

    it.each(lists)('%s: either date can be missing', async (_table, add) => {
      await expect(add(early, late)).resolves.toBeDefined();
      await expect(add(early, early)).resolves.toBeDefined();
      await expect(add(early)).resolves.toBeDefined();
      await expect(add(undefined, late)).resolves.toBeDefined();
    });

    it('refuses an end date on a current job or project', async () => {
      const current = { isCurrent: true, startDate: early };

      await expect(addJob(current)).resolves.toBeDefined();
      await expect(addProject(current)).resolves.toBeDefined();
      await expect(addJob({ ...current, endDate: late })).rejects.toThrow(
        'user_experiences_current_check',
      );
      await expect(addProject({ ...current, endDate: late })).rejects.toThrow(
        'user_projects_current_check',
      );
    });
  });

  it('puts a highlight under exactly one job or project', async () => {
    const [job, project] = [await addJob(), await addProject()];
    const add = (parents: { experienceId?: string; projectId?: string }) =>
      prisma.userHighlight.create({ data: { text: 'Did it', ...parents } });
    const both = { experienceId: job.id, projectId: project.id };

    await expect(add({ experienceId: job.id })).resolves.toBeDefined();
    await expect(add({ projectId: project.id })).resolves.toBeDefined();
    await expect(add({})).rejects.toThrow('user_highlights_one_parent_check');
    await expect(add(both)).rejects.toThrow('user_highlights_one_parent_check');
  });

  describe('demographics', () => {
    type Details = Omit<
      Prisma.UserPrivateDetailsUncheckedCreateInput,
      'userId'
    >;
    const save = (details: Details) =>
      prisma.userPrivateDetails.create({ data: { userId, ...details } });

    it.each<Details>([
      { declinedDemographics: ['DATE_OF_BIRTH'], dateOfBirth: new Date(0) },
      { declinedDemographics: ['GENDER'], gender: 'Woman' },
      { declinedDemographics: ['PRONOUNS'], pronouns: 'they/them' },
      { declinedDemographics: ['ETHNICITY'], ethnicity: 'Asian' },
      { declinedDemographics: ['VETERAN'], isVeteran: false },
      { declinedDemographics: ['DISABILITY'], hasDisability: false },
      { declinedDemographics: ['ORIENTATION'], orientation: 'Bisexual' },
    ])('refuses an answer that was also declined: %j', async (details) => {
      await expect(save(details)).rejects.toThrow(
        'user_private_details_declined_check',
      );
    });

    it('allows answering one and declining another', async () => {
      await expect(
        save({ gender: 'Woman', declinedDemographics: ['ETHNICITY'] }),
      ).resolves.toMatchObject({ gender: 'Woman', ethnicity: null });
    });
  });
});
