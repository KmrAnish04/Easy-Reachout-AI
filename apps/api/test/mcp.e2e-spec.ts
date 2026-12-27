import { Logger, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Permission, toolCallListSchema } from '@easy-reachout-ai/shared';
import cookieParser from 'cookie-parser';
import { AddressInfo } from 'net';
import request from 'supertest';
import { AccessTokensService } from '../src/access-tokens/access-tokens.service';
import { RejectedCalls } from '../src/access-tokens/rejected-calls';
import { AppModule } from '../src/app.module';
import { addDays, todayIn } from '../src/jobs/job-dates';
import { JobsService } from '../src/jobs/jobs.service';
import { REQUESTS_PER_MINUTE } from '../src/mcp/mcp.controller';
import {
  KEEP_MS,
  ToolCallsCleaner,
} from '../src/mcp/tool-calls/tool-calls.cleaner';
import { ToolCallsRepository } from '../src/mcp/tool-calls/tool-calls.repository';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const ALL: Permission[] = ['jobs:read', 'jobs:write'];
const LINK = 'https://in.indeed.com/viewjob?jk=abc123';

describe('/mcp (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let clients: Client[];
  let user: { id: string };

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    await app.listen(0);
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    clients = [];
    await prisma.user.deleteMany({});
    user = await createUser('mcp@example.com');
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await Promise.all(clients.map((client) => client.close()));
  });

  const createUser = (email: string, timezone?: string) =>
    prisma.user.create({ data: { email, passwordHash: 'x', timezone } });

  const createToken = (userId = user.id, permissions = ALL) =>
    app
      .get(AccessTokensService)
      .create(userId, { name: 'Test', permissions, expiresInDays: 1 });

  /** Connects the way a real agent does, with the SDK's own client. */
  async function connect(userId = user.id, permissions = ALL) {
    const { id: tokenId, token } = await createToken(userId, permissions);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const client = new Client({ name: 'test', version: '1' });
    clients.push(client);
    await client.connect(
      new StreamableHTTPClientTransport(
        new URL(`http://localhost:${port}/mcp`),
        {
          requestInit: {
            headers: {
              Authorization: `Bearer ${token}`,
              'User-Agent': 'test-agent/1.0',
            },
          },
        },
      ),
    );

    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const result = await client.callTool({ name, arguments: args });
      const [{ text }] = result.content as { text: string }[];
      return { isError: result.isError ?? false, ...JSON.parse(text) };
    };
    return {
      client,
      token,
      tokenId,
      call,
      add: (args: object = {}) =>
        call('add_job', { title: 'Backend Engineer', ...args }),
      search: (args: Record<string, unknown> = {}) => call('search_jobs', args),
    };
  }

  const post = (token: string) =>
    request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${token}`)
      .set('Accept', 'application/json, text/event-stream');
  const ping = { jsonrpc: '2.0', id: 1, method: 'ping' };

  describe('the endpoint', () => {
    it('needs an access token, and logs a rejected one without it', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      const token = `ero_${'a'.repeat(43)}`;

      await request(app.getHttpServer()).post('/mcp').send(ping).expect(401);
      await post(token).send(ping).expect(401);

      expect(warn).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(warn.mock.calls)).not.toContain(token);
      expect(await prisma.mcpToolCall.count()).toBe(0);
    });

    it('refuses other websites', async () => {
      const { token } = await createToken();

      await post(token)
        .set('Origin', 'https://evil.example')
        .send(ping)
        .expect(403);
      await post(token)
        .set('Origin', 'http://localhost:3000')
        .send(ping)
        .expect(200);
      await post(token).send(ping).expect(200);
    });

    it('has no streams, sessions or batches', async () => {
      const { token } = await createToken();
      const auth = `Bearer ${token}`;
      const http = () => request(app.getHttpServer());

      const get = await http().get('/mcp').set('Authorization', auth);
      expect([get.status, get.headers.allow]).toEqual([405, 'POST']);
      await http().delete('/mcp').set('Authorization', auth).expect(405);
      const { headers } = await post(token).send(ping).expect(200);
      expect(headers['mcp-session-id']).toBeUndefined();
      await post(token).send([ping, ping]).expect(400);
    });

    it('limits requests per token', async () => {
      const { token } = await createToken();
      const { token: other } = await createToken();

      for (let i = 0; i < REQUESTS_PER_MINUTE; i++) {
        await post(token).send(ping).expect(200);
      }

      await post(token).send(ping).expect(429);
      await post(other).send(ping).expect(200);
    });
  });

  it('answers 429 to an address that sent too many bad tokens', async () => {
    jest.spyOn(app.get(RejectedCalls), 'isBlocked').mockReturnValue(true);

    const response = await request(app.getHttpServer()).post('/mcp').send({});

    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  describe('permissions', () => {
    it.each([
      [['jobs:read'], ['search_jobs', 'get_job']],
      [['jobs:write'], ['add_job', 'change_status', 'update_job']],
      [
        ALL,
        ['search_jobs', 'get_job', 'add_job', 'change_status', 'update_job'],
      ],
    ] as [Permission[], string[]][])('%j lists %j', async (given, names) => {
      const { client } = await connect(user.id, given);

      const { tools } = await client.listTools();

      expect(tools.map(({ name }) => name)).toEqual(names);
    });

    it('describes the tools, and which only read or overwrite', async () => {
      const { client } = await connect();

      const { tools } = await client.listTools();

      expect(
        tools.map(({ annotations: a }) => [
          a?.readOnlyHint,
          a?.destructiveHint,
        ]),
      ).toEqual([
        [true, false],
        [true, false],
        [false, false],
        [false, true],
        [false, true],
      ]);
      const { inputSchema } = tools[2];
      expect(inputSchema.required).toEqual(['title']);
      expect(inputSchema.properties).toHaveProperty('postUrl.description');
      // Neither may come from the agent.
      expect(inputSchema.properties).not.toHaveProperty('today');
      expect(inputSchema.properties).not.toHaveProperty('userId');
    });

    it('refuses a tool the token may not use, even if called', async () => {
      const reader = await connect(user.id, ['jobs:read']);
      const writer = await connect(user.id, ['jobs:write']);

      const added = await reader.add();
      const found = await writer.search();
      const { job } = await writer.add();
      const refused = [
        await writer.call('get_job', { jobId: job.id }),
        await reader.call('change_status', { jobId: job.id, status: 'OFFER' }),
        await reader.call('update_job', { jobId: job.id, title: 'Changed' }),
      ];

      expect(added).toMatchObject({
        isError: true,
        error: expect.stringContaining('jobs:write'),
      });
      expect(found.isError).toBe(true);
      expect(refused.map(({ isError }) => isError)).toEqual([true, true, true]);
      expect(await prisma.job.findMany()).toMatchObject([
        { title: 'Backend Engineer', status: 'SAVED' },
      ]);
    });
  });

  describe('search_jobs', () => {
    it("never finds another user's jobs", async () => {
      const other = await createUser('other@example.com');
      await (await connect(other.id)).add({ title: 'Theirs' });
      const mine = await connect();

      expect(await mine.search()).toMatchObject({ jobs: [], total: 0 });
      expect(await mine.search({ query: 'Theirs' })).toMatchObject({
        total: 0,
      });
      // Not even by naming the other user.
      expect(await mine.search({ userId: other.id })).toMatchObject({
        isError: true,
      });
    });

    it('returns short results in pages', async () => {
      const agent = await connect();
      for (const title of ['A', 'B', 'C']) {
        await agent.add({
          title,
          company: 'Acme',
          description: 'long text',
          applyMethods: [{ type: 'EMAIL', value: 'hr@example.com' }],
        });
      }

      const page = await agent.search({
        query: 'acme',
        sort: 'title',
        order: 'asc',
        page: 2,
        pageSize: 2,
      });

      expect(page).toMatchObject({ total: 3, page: 2, pages: 2 });
      expect(page.jobs).toEqual([
        {
          id: expect.any(String),
          title: 'C',
          company: 'Acme',
          status: 'SAVED',
          addedOn: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
        },
      ]);
    });

    it('filters', async () => {
      const agent = await connect();
      await agent.add({ title: 'A', status: 'APPLIED' });
      await agent.add({ title: 'B', source: 'NAUKRI' });

      const applied = await agent.search({ status: ['APPLIED'] });
      const naukri = await agent.search({ source: ['NAUKRI', 'INDEED'] });

      expect(applied.jobs).toMatchObject([{ title: 'A' }]);
      expect(naukri.jobs).toMatchObject([{ title: 'B' }]);
    });
  });

  it("gives the day a job was added in the user's own timezone", async () => {
    await prisma.user.update({
      where: { id: user.id },
      data: { timezone: 'Asia/Kolkata' },
    });
    const agent = await connect();
    const { job } = await agent.add();
    await prisma.job.update({
      where: { id: job.id },
      data: { createdAt: new Date('2026-12-27T20:30:00Z') }, // 02:00 in India
    });

    const { jobs } = await agent.search();

    expect(jobs[0].addedOn).toBe('2026-12-28');
  });

  describe('add_job', () => {
    it('saves the job as added by an agent', async () => {
      const added = await (
        await connect()
      ).add({
        company: 'Acme',
        postUrl: LINK,
        skills: ['Node.js'],
        people: [{ name: 'Priya' }],
      });

      expect(added).toMatchObject({ outcome: 'added', isError: false });
      expect(added.link).toBe(`http://localhost:3000/jobs/${added.job.id}`);
      expect(
        await prisma.job.findUnique({
          where: { id: added.job.id },
          include: { people: true, statusChanges: true },
        }),
      ).toMatchObject({
        userId: user.id,
        addedBy: 'AGENT',
        postUrl: LINK,
        people: [{ name: 'Priya' }],
        statusChanges: [{ toStatus: 'SAVED' }],
      });
    });

    it.each(['Pacific/Kiritimati', 'Etc/GMT+12', null])(
      "uses the user's own date in %s",
      async (timezone) => {
        const local = await createUser(
          'local@example.com',
          timezone ?? undefined,
        );

        const { job } = await (
          await connect(local.id)
        ).add({
          status: 'APPLIED',
        });

        const today = todayIn(timezone);
        expect(job).toMatchObject({
          appliedDate: today,
          nextStep: 'Follow up',
          nextStepDate: addDays(today, 5),
        });
      },
    );

    it.each([
      [{ title: ' ' }, 'title: Enter a job title'],
      [{ postUrl: 'javascript:alert(1)' }, 'postUrl: Enter a full link'],
      [{ experienceMin: 5, experienceMax: 2 }, 'experienceMax: '],
      [{ nextStepDate: '2027-01-01' }, 'nextStep: '],
      [{ userId: 'someone-else' }, 'userId'],
      [{ addedBy: 'USER' }, 'addedBy'],
    ])('refuses %j and says why', async (args, message) => {
      const result = await (await connect()).add(args);

      expect(result).toMatchObject({
        isError: true,
        error: expect.stringContaining(message),
      });
      expect(await prisma.job.count()).toBe(0);
    });
  });

  describe('duplicates', () => {
    it('returns the saved job for the same link, even when confirmed', async () => {
      const agent = await connect();
      const first = await agent.add({ postUrl: LINK });

      const second = await agent.add({
        title: 'Another title',
        postUrl: `${LINK}&utm_source=mail&from=share`,
        confirmedDifferentJob: true,
      });

      expect(second).toMatchObject({
        outcome: 'already_saved',
        job: { id: first.job.id, title: 'Backend Engineer' },
      });
      expect(await prisma.job.count()).toBe(1);
    });

    it('saves one job when the same link is added at the same moment', async () => {
      const agents = await Promise.all([connect(), connect(), connect()]);

      const results = await Promise.all(
        agents.flatMap((agent) => [
          agent.add({ postUrl: LINK }),
          agent.add({ postUrl: `${LINK}&utm_source=x` }),
        ]),
      );

      expect(results.map(({ outcome }) => outcome).sort()).toEqual([
        'added',
        ...Array(5).fill('already_saved'),
      ]);
      expect(await prisma.job.count()).toBe(1);
    });

    it('asks first for the same title and company', async () => {
      const agent = await connect();
      const first = await agent.add({ company: 'Acme', postUrl: LINK });
      const similar = {
        title: 'backend engineer',
        company: 'ACME',
        postUrl: 'https://acme.example/jobs/9',
      };

      const second = await agent.add(similar);

      expect(second).toMatchObject({
        outcome: 'possible_duplicate',
        isError: false,
        existingJobs: [{ id: first.job.id }],
      });
      expect(await prisma.job.count()).toBe(1);

      const third = await agent.add({
        ...similar,
        confirmedDifferentJob: true,
      });
      expect(third.outcome).toBe('added');
      expect(await prisma.job.count()).toBe(2);
    });

    it('saves a similar job at another company, or with another jk', async () => {
      const agent = await connect();
      await agent.add({ company: 'Acme', postUrl: LINK });

      const { outcome } = await agent.add({
        company: 'Globex',
        postUrl: 'https://in.indeed.com/viewjob?jk=zzz999',
      });

      expect(outcome).toBe('added');
    });

    it("doesn't look at, or show, another user's jobs", async () => {
      const other = await createUser('other@example.com');
      await (await connect(other.id)).add({ postUrl: LINK });

      const mine = await (await connect()).add({ postUrl: LINK });

      expect(mine.outcome).toBe('added');
    });
  });

  describe('tools for a saved job', () => {
    const NOT_FOUND = 'Job not found. Use search_jobs to find its id.';

    it('get_job returns everything saved', async () => {
      const agent = await connect();
      const { job: added } = await agent.add({
        notes: 'Ask about the team',
        description: 'Build APIs',
        people: [{ name: 'Priya', phone: '+91 98765 43210' }],
        applyMethods: [{ type: 'EMAIL', value: 'hr@example.com' }],
      });

      const { job } = await agent.call('get_job', { jobId: added.id });

      expect(job).toMatchObject({
        id: added.id,
        notes: 'Ask about the team',
        description: 'Build APIs',
        addedBy: 'AGENT',
        people: [{ name: 'Priya', role: 'OTHER', phone: '+91 98765 43210' }],
        applyMethods: [{ type: 'EMAIL', value: 'hr@example.com' }],
      });
      expect(job).not.toHaveProperty('salary'); // empty
    });

    it("change_status follows the web app's rules", async () => {
      const agent = await connect();
      const { job: added } = await agent.add();

      const { job } = await agent.call('change_status', {
        jobId: added.id,
        status: 'APPLIED',
      });

      expect(job).toMatchObject({
        status: 'APPLIED',
        appliedDate: todayIn(null),
        nextStep: 'Follow up',
      });
      const history = await prisma.jobStatusChange.findMany({
        where: { jobId: added.id },
        orderBy: { changedAt: 'asc' },
      });
      expect(history.map(({ toStatus }) => toStatus)).toEqual([
        'SAVED',
        'APPLIED',
      ]);
    });

    it('update_job changes only what is sent', async () => {
      const agent = await connect();
      const { job: added } = await agent.add({
        company: 'Acme',
        notes: 'Keep me',
        skills: ['Node.js'],
        people: [{ name: 'Priya' }],
        applyMethods: [{ type: 'EMAIL', value: 'hr@example.com' }],
      });

      const result = await agent.call('update_job', {
        jobId: added.id,
        salary: '20 LPA',
        deadline: '2027-02-01',
      });

      expect(result.message).toBe('Saved. Changed: salary, deadline.');
      const { job } = await agent.call('get_job', { jobId: added.id });
      expect(job).toMatchObject({
        title: 'Backend Engineer',
        company: 'Acme',
        salary: '20 LPA',
        deadline: '2027-02-01',
        notes: 'Keep me',
        skills: ['Node.js'],
        people: [{ name: 'Priya' }],
        applyMethods: [{ value: 'hr@example.com' }],
      });
    });

    it.each([
      [{ notes: '' }, "Can't clear notes"],
      [{ company: null, salary: ' ' }, "Can't clear company, salary"],
      [{ skills: [] }, "Can't clear skills"],
      [{ title: '' }, 'title: Enter a job title'],
      [{ people: [] }, 'people'],
      [{ applyMethods: [] }, 'applyMethods'],
      [{ status: 'OFFER' }, 'status'],
      [{ addedBy: 'USER' }, 'addedBy'],
      [{ experienceMin: 9 }, 'experienceMax'],
      [{}, 'Send at least one field'],
    ])('update_job refuses %j and changes nothing', async (args, message) => {
      const agent = await connect();
      const { job } = await agent.add({
        company: 'Acme',
        salary: '10 LPA',
        notes: 'Keep me',
        skills: ['Node.js'],
        experienceMax: 3,
        people: [{ name: 'Priya' }],
      });
      const saved = () =>
        prisma.job.findUnique({
          where: { id: job.id },
          include: { people: true, applyMethods: true },
        });
      const before = await saved();

      const result = await agent.call('update_job', { jobId: job.id, ...args });

      expect(result).toMatchObject({
        isError: true,
        error: expect.stringContaining(message),
      });
      expect(await saved()).toEqual(before);
    });

    it.each([
      ['get_job', {}],
      ['change_status', { status: 'OFFER' }],
      ['update_job', { title: 'Mine now' }],
    ])("%s can't reach another user's job", async (tool, args) => {
      const other = await createUser('other@example.com');
      const { job } = await (await connect(other.id)).add();
      const mine = await connect();

      const theirs = await mine.call(tool, { jobId: job.id, ...args });
      const missing = await mine.call(tool, { jobId: 'nope', ...args });

      expect(theirs).toMatchObject({ isError: true, error: NOT_FOUND });
      expect(missing.error).toBe(NOT_FOUND);
      expect(await prisma.job.findMany()).toMatchObject([
        { title: 'Backend Engineer', status: 'SAVED' },
      ]);
    });
  });

  describe('GET /tool-calls', () => {
    async function signIn(email: string) {
      const credentials = { email, password: 'Password123' };
      const http = () => request(app.getHttpServer());
      await http().post('/auth/register').send(credentials).expect(201);
      const login = await http().post('/auth/login').send(credentials);
      const cookie = findCookie(login, 'accessToken');
      const { id } = await prisma.user.findUniqueOrThrow({ where: { email } });
      return {
        id,
        calls: async (query = {}) => {
          const { body } = await http()
            .get('/tool-calls')
            .query(query)
            .set('Cookie', cookie)
            .expect(200);
          return toolCallListSchema.strict().parse(body);
        },
      };
    }

    it('shows the user their own calls, newest first', async () => {
      const me = await signIn('me@example.com');
      const other = await signIn('other@example.com');
      const agent = await connect(me.id);
      const { job, requestId } = await agent.add({ company: 'Acme' });
      await agent.call('change_status', { jobId: job.id, status: 'APPLIED' });
      const failed = await agent.call('get_job', { jobId: 'nope' });
      await app.get(AccessTokensService).revoke(me.id, agent.tokenId);

      const { items, nextCursor } = await me.calls();

      const token = { name: 'Test', last4: agent.token.slice(-4) };
      const about = { id: job.id, title: 'Backend Engineer', company: 'Acme' };
      expect(nextCursor).toBeNull();
      expect(items).toMatchObject([
        {
          tool: 'get_job',
          result: 'failed',
          error: failed.error,
          token,
          job: null,
        },
        { tool: 'change_status', result: 'APPLIED', token, job: about },
        {
          tool: 'add_job',
          result: 'added',
          requestId,
          error: null,
          job: about,
        },
      ]);
      expect((await other.calls()).items).toEqual([]);
    });

    it('comes in pages without gaps or repeats', async () => {
      const me = await signIn('me@example.com');
      const createdAt = new Date();
      await prisma.mcpToolCall.createMany({
        data: Array.from({ length: 45 }, (_, i) => ({
          requestId: String(i),
          userId: me.id,
          tool: 'search_jobs',
          result: 'found 0',
          durationMs: 1,
          createdAt, // all at once, the hardest case
        })),
      });

      const first = await me.calls();
      const second = await me.calls({ cursor: first.nextCursor });
      const third = await me.calls({ cursor: second.nextCursor });

      const pages = [first, second, third].map(({ items }) => items);
      expect(pages.map(({ length }) => length)).toEqual([20, 20, 5]);
      expect(new Set(pages.flat().map(({ id }) => id)).size).toBe(45);
      expect(third.nextCursor).toBeNull();
    });

    it('needs the normal login, not a token', async () => {
      const { token } = await createToken();
      const http = () => request(app.getHttpServer());

      await http().get('/tool-calls').expect(401);
      await http()
        .get('/tool-calls')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });

  describe('the saved history', () => {
    const history = () =>
      prisma.mcpToolCall.findMany({ orderBy: { createdAt: 'asc' } });

    it('has every call, with the request id the agent got', async () => {
      const agent = await connect();
      const added = await agent.add({ postUrl: LINK });
      const again = await agent.add({ postUrl: LINK });
      const found = await agent.search({ query: 'engineer' });

      const common = {
        userId: user.id,
        tokenId: agent.tokenId,
        userAgent: 'test-agent/1.0',
        error: null,
        durationMs: expect.any(Number),
      };
      const jobId = added.job.id;
      expect(await history()).toMatchObject([
        {
          ...common,
          requestId: added.requestId,
          tool: 'add_job',
          result: 'added',
          jobId,
          input: { title: 'Backend Engineer', postUrl: LINK },
        },
        {
          ...common,
          requestId: again.requestId,
          result: 'already_saved',
          jobId,
        },
        {
          ...common,
          requestId: found.requestId,
          tool: 'search_jobs',
          result: 'found 1',
          jobId: null,
          input: { query: 'engineer' },
        },
      ]);
    });

    it('has failed calls too: bad input, no permission, no such tool', async () => {
      const agent = await connect(user.id, ['jobs:write']);
      const results = [
        await agent.add({ title: '' }),
        await agent.search(),
        await agent.call('delete_job', { id: 'x' }),
      ];

      const rows = await history();

      expect(rows.map(({ tool }) => tool)).toEqual([
        'add_job',
        'search_jobs',
        'delete_job',
      ]);
      rows.forEach((row, i) => {
        expect(row).toMatchObject({
          result: 'failed',
          requestId: results[i].requestId,
          error: results[i].error,
        });
      });
    });

    it('leaves out the token and private text', async () => {
      const agent = await connect();
      await agent.add({
        company: `Acme ${agent.token}`,
        notes: 'PRIVATE',
        description: 'PRIVATE',
        people: [{ name: 'PRIVATE', phone: '+91 98765 43210' }],
        applyMethods: [{ type: 'EMAIL', value: 'private@example.com' }],
      });

      const rows = JSON.stringify(await history());

      expect(rows).toContain('Backend Engineer');
      expect(rows).not.toMatch(/PRIVATE|98765|private@/);
      expect(rows).not.toContain(agent.token);
    });

    it('leaves private text out of the saved errors too', async () => {
      const agent = await connect();
      const wrongRole = await agent.add({
        people: [{ name: 'Priya', role: 'PRIVATE +91 98765 43210' }],
      });
      await agent.add({ applyMethods: [{ type: 'private@example.com' }] });
      await agent.add({ 'PRIVATE note': 'x' });

      const rows = await history();

      expect(wrongRole.error).toContain('PRIVATE'); // the agent sent it
      expect(rows).toHaveLength(3);
      expect(rows[0].error).toBe(
        'people.0.role: Not one of the allowed values',
      );
      expect(JSON.stringify(rows)).not.toMatch(/PRIVATE|98765|private@/);
    });

    it('hides the details of an unexpected error from the agent', async () => {
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      jest
        .spyOn(app.get(JobsService), 'list')
        .mockRejectedValue(new Error('password=hunter2'));

      const result = await (await connect()).search();

      expect(result.isError).toBe(true);
      expect(JSON.stringify([result, await history()])).not.toContain(
        'hunter2',
      );
      expect(log.mock.calls[0][0]).toContain(result.requestId);
    });

    it("still answers when the call can't be saved", async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation();
      jest
        .spyOn(app.get(ToolCallsRepository), 'save')
        .mockRejectedValue(new Error('down'));

      expect((await (await connect()).add()).outcome).toBe('added');
    });

    it('is deleted after 30 days', async () => {
      const row = (age: number) => ({
        requestId: String(age),
        userId: user.id,
        tool: 'search_jobs',
        result: 'found 0',
        durationMs: 1,
        createdAt: new Date(Date.now() - age),
      });
      await prisma.mcpToolCall.createMany({
        data: [row(KEEP_MS + 60_000), row(KEEP_MS - 60_000)],
      });

      await app.get(ToolCallsCleaner).clean();

      expect(await history()).toMatchObject([
        { requestId: String(KEEP_MS - 60_000) },
      ]);
    });
  });
});
