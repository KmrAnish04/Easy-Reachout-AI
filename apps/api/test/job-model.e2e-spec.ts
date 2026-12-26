import { PrismaService } from '../src/prisma/prisma.service';

describe('Job tables (e2e)', () => {
  const prisma = new PrismaService();
  let userId: string;

  beforeAll(() => prisma.onModuleInit());
  afterAll(() => prisma.onModuleDestroy());

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    const user = await prisma.user.create({
      data: { email: 'jobs@example.com', passwordHash: 'hash' },
    });
    userId = user.id;
  });

  const createFullJob = () =>
    prisma.job.create({
      data: {
        userId,
        title: 'Backend Engineer',
        applyMethods: {
          create: [
            { type: 'LINK', value: 'https://example.com/apply' },
            { type: 'EMAIL', value: 'hr@example.com', position: 1 },
          ],
        },
        people: { create: { name: 'Priya', role: 'RECRUITER' } },
        statusChanges: { create: { toStatus: 'SAVED' } },
      },
    });

  const countChildren = () =>
    Promise.all([
      prisma.jobApplyMethod.count(),
      prisma.jobPerson.count(),
      prisma.jobStatusChange.count(),
    ]);

  it('needs only a title, and starts as Saved', async () => {
    const job = await prisma.job.create({ data: { userId, title: 'Dev' } });

    expect(job).toMatchObject({ status: 'SAVED', skills: [], company: null });
  });

  it("deletes a job's rows in the other three tables, and no others", async () => {
    const job = await createFullJob();
    await createFullJob();
    expect(await countChildren()).toEqual([4, 2, 2]);

    await prisma.job.delete({ where: { id: job.id } });

    expect(await countChildren()).toEqual([2, 1, 1]);
  });

  it("deletes a user's jobs with the user", async () => {
    await createFullJob();

    await prisma.user.delete({ where: { id: userId } });

    expect(await prisma.job.count()).toBe(0);
    expect(await countChildren()).toEqual([0, 0, 0]);
  });

  it.each([
    { experienceMin: 5, experienceMax: 2 },
    { experienceMin: -1 },
    { experienceMax: -1 },
  ])('rejects the experience range %j', async (range) => {
    await expect(
      prisma.job.create({ data: { userId, title: 'Dev', ...range } }),
    ).rejects.toThrow('jobs_experience_check');
  });

  it.each([
    { experienceMin: 2 },
    { experienceMax: 5 },
    { experienceMin: 0, experienceMax: 0 },
  ])('accepts the experience range %j', async (range) => {
    await expect(
      prisma.job.create({ data: { userId, title: 'Dev', ...range } }),
    ).resolves.toMatchObject(range);
  });

  it('rejects a next step date without a next step', async () => {
    await expect(
      prisma.job.create({
        data: { userId, title: 'Dev', nextStepDate: new Date('2026-12-28') },
      }),
    ).rejects.toThrow('jobs_next_step_check');
  });
});
