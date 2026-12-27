import { PrismaService } from '../src/prisma/prisma.service';

describe('MCP tables (e2e)', () => {
  const prisma = new PrismaService();
  let userId: string;

  beforeAll(() => prisma.onModuleInit());
  afterAll(() => prisma.onModuleDestroy());

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    const user = await prisma.user.create({
      data: { email: 'mcp@example.com', passwordHash: 'hash' },
    });
    userId = user.id;
  });

  const addJob = (postUrl?: string) =>
    prisma.job.create({ data: { userId, title: 'Dev', postUrl } });

  describe('cleaned-up post link', () => {
    const plain = 'https://example.com/jobs/1';

    it.each([
      ['nothing to clean', plain, plain],
      ['utm parts', `${plain}?utm_source=x&UTM_Medium=y`, plain],
      ['click ids', `${plain}?gclid=1&fbclid=2`, plain],
      [
        'http, www, capitals and port',
        'HTTP://WWW.Example.com:80/jobs/1',
        plain,
      ],
      ['a last slash', `${plain}/?`, plain],
      ['a text highlight', `${plain}#:~:text=Apply%20now`, plain],
      ['the order of parts', `${plain}?b=2&utm_id=3&a=1`, `${plain}?a=1&b=2`],
      [
        "Indeed's jk",
        'https://in.indeed.com/viewjob?from=serp&jk=ab12&tk=9&utm_source=x',
        'https://in.indeed.com/viewjob?jk=ab12',
      ],
      [
        "LinkedIn's currentJobId",
        'https://www.linkedin.com/jobs/search/?currentJobId=42&trackingId=a&refId=b',
        'https://linkedin.com/jobs/search?currentJobId=42',
      ],
      [
        "Naukri's session parts",
        'https://www.naukri.com/job-listings-dev-123?src=jobsearchDesk&sid=1&xp=2&px=1',
        'https://naukri.com/job-listings-dev-123',
      ],
      [
        "Greenhouse's gh_jid",
        `${plain}?gh_src=x&gh_jid=7`,
        `${plain}?gh_jid=7`,
      ],
    ])('handles %s', async (_name, link, expected) => {
      const job = await addJob(link);

      expect(job).toMatchObject({ postUrl: link, postUrlKey: expected });
    });

    it.each([
      ['capitals in the path', 'https://example.com/jobs/aB'],
      ['parts it does not know', 'https://example.com/jobs?ref=1&src=2'],
      ['a job in the fragment', 'https://example.com/careers#/jobs/12'],
      ['a name that only looks like utm_', 'https://example.com/?utmost=1'],
    ])('keeps %s', async (_name, link) => {
      const { postUrlKey } = await addJob(link);

      expect(postUrlKey).toBe(link.replace('.com/?', '.com?'));
    });

    it('gives the same result when it cleans its own result', async () => {
      const first = await addJob(`${plain}/?b=2&utm_source=x&a=1#/apply`);
      const second = await addJob(first.postUrlKey!);

      expect(second.postUrlKey).toBe(first.postUrlKey);
    });

    it('follows edits, and is empty without a link', async () => {
      const { id, postUrlKey } = await addJob();
      expect(postUrlKey).toBeNull();
      const save = (postUrl: string | null) =>
        prisma.job.update({ where: { id }, data: { postUrl } });

      expect((await save(`${plain}?utm_source=x`)).postUrlKey).toBe(plain);
      expect((await save(null)).postUrlKey).toBeNull();
    });

    it('allows the same link twice', async () => {
      await addJob(plain);

      await expect(addJob(plain)).resolves.toMatchObject({ postUrlKey: plain });
    });

    it('finds a saved job by cleaning the new link in SQL', async () => {
      const job = await addJob(`${plain}?utm_source=linkedin`);
      const link = `${plain}/?utm_source=google`;

      const found = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM jobs
        WHERE user_id = ${userId} AND post_url_key = clean_post_url(${link})`;

      expect(found).toEqual([{ id: job.id }]);
    });
  });

  it('marks a job as added by the user unless told otherwise', async () => {
    expect((await addJob()).addedBy).toBe('USER');
  });

  describe('tokens and tool calls', () => {
    const addToken = () =>
      prisma.accessToken.create({
        data: {
          userId,
          name: 'Claude Code',
          tokenHash: 'hash',
          last4: 'abcd',
          permissions: ['jobs:read'],
          expiresAt: new Date('2027-03-27'),
        },
      });

    const addCall = async () => {
      const [token, job] = [await addToken(), await addJob()];
      const call = await prisma.mcpToolCall.create({
        data: {
          requestId: 'request-1',
          userId,
          tokenId: token.id,
          tool: 'add_job',
          input: { title: 'Dev' },
          result: 'added',
          jobId: job.id,
          durationMs: 12,
        },
      });
      return { call, job };
    };

    it('refuses two tokens with the same hash', async () => {
      await addToken();

      await expect(addToken()).rejects.toThrow('Unique constraint');
    });

    it('keeps the call when its job is deleted', async () => {
      const { call, job } = await addCall();

      await prisma.job.delete({ where: { id: job.id } });

      expect(
        await prisma.mcpToolCall.findUnique({ where: { id: call.id } }),
      ).toMatchObject({ jobId: null, tool: 'add_job' });
    });

    it('deletes both with the user', async () => {
      await addCall();

      await prisma.user.delete({ where: { id: userId } });

      expect(await prisma.accessToken.count()).toBe(0);
      expect(await prisma.mcpToolCall.count()).toBe(0);
    });
  });
});
