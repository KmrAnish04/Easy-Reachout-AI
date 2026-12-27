import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import {
  JobListResponse,
  jobListSchema,
  jobSchema,
  jobStatusSchema,
} from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { addDays, toDay } from '../src/jobs/job-dates';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const TODAY = toDay(new Date());

describe('/jobs (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let user: Awaited<ReturnType<typeof signIn>>;

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    // One open server, so requests sent together don't each start their own.
    await app.listen(0);
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    user = await signIn('jobs@example.com');
  });

  const http = () => request(app.getHttpServer());

  async function signIn(email: string) {
    const credentials = { email, password: 'Password123' };
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http()
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    const cookie = findCookie(login, 'accessToken');

    return {
      list: (query: object = {}) =>
        http().get('/jobs').query(query).set('Cookie', cookie),
      add: (body: object = {}) =>
        http()
          .post('/jobs')
          .set('Cookie', cookie)
          .send({ title: 'Backend Engineer', today: TODAY, ...body }),
      get: (id: string) => http().get(`/jobs/${id}`).set('Cookie', cookie),
      update: (id: string, body: object) =>
        http()
          .patch(`/jobs/${id}`)
          .set('Cookie', cookie)
          .send({ today: TODAY, ...body }),
      setStatus: (id: string, status: string, today = TODAY) =>
        http()
          .patch(`/jobs/${id}/status`)
          .set('Cookie', cookie)
          .send({ status, today }),
      remove: (id: string) =>
        http().delete(`/jobs/${id}`).set('Cookie', cookie),
    };
  }

  const history = (job: { statusChanges: { [key: string]: unknown }[] }) =>
    job.statusChanges.map((c) => [c.fromStatus, c.toStatus]);

  const fullJob = {
    title: 'Backend Engineer',
    company: 'Acme',
    location: 'Bengaluru',
    workMode: 'HYBRID',
    jobType: 'FULL_TIME',
    experienceMin: 1,
    experienceMax: 3,
    salary: '12-18 LPA',
    skills: ['Node.js', 'PostgreSQL'],
    deadline: '2027-01-15',
    postUrl: 'https://example.com/jobs/1',
    source: 'LINKEDIN',
    description: 'Build APIs',
    status: 'SAVED',
    appliedDate: null,
    nextStep: 'Message Priya',
    nextStepDate: '2026-12-29',
    notes: 'Looks good',
    applyMethods: [
      { type: 'LINK', value: 'https://example.com/apply', note: null },
      { type: 'EMAIL', value: 'hr@example.com', note: 'Job ID in subject' },
    ],
    people: [
      {
        name: 'Priya',
        role: 'RECRUITER',
        email: 'priya@example.com',
        phone: '+91 98765 43210',
        profileUrl: 'https://example.com/in/priya',
      },
      {
        name: 'Arjun',
        role: 'REFERRAL',
        email: null,
        phone: null,
        profileUrl: null,
      },
    ],
  };

  it('requires a signed-in user', async () => {
    await http().get('/jobs').expect(401);
    await http().post('/jobs').send({}).expect(401);
    await http().get('/jobs/x').expect(401);
    await http().patch('/jobs/x').send({}).expect(401);
    await http().patch('/jobs/x/status').send({}).expect(401);
    await http().delete('/jobs/x').expect(401);
  });

  describe('add, view, edit and delete', () => {
    it('saves a job with only a title', async () => {
      const { body } = await user.add({ company: '  ' }).expect(201);

      expect(jobSchema.parse(body)).toMatchObject({
        title: 'Backend Engineer',
        company: null,
        status: 'SAVED',
        appliedDate: null,
        nextStep: null,
        applyMethods: [],
      });
      expect(history(body)).toEqual([[null, 'SAVED']]);
    });

    it('saves and returns every field, in the order entered', async () => {
      const { body } = await user.add(fullJob).expect(201);

      const saved = await user.get(body.id).expect(200);

      expect(jobSchema.parse(saved.body)).toMatchObject(fullJob);
    });

    it('changes only the fields that are sent', async () => {
      const { body: job } = await user.add(fullJob).expect(201);

      await user.update(job.id, { title: 'Senior Engineer' }).expect(200);
      expect((await user.get(job.id)).body).toMatchObject({
        ...fullJob,
        title: 'Senior Engineer',
      });

      await user.update(job.id, {}).expect(200);
      expect((await user.get(job.id)).body).toMatchObject({
        ...fullJob,
        title: 'Senior Engineer',
      });
    });

    it('clears fields that are sent empty', async () => {
      const { body: job } = await user.add(fullJob).expect(201);
      const cleared = { company: null, deadline: null, skills: [], people: [] };

      const { body } = await user
        .update(job.id, { ...cleared, company: '' })
        .expect(200);

      expect(body).toMatchObject({ ...fullJob, ...cleared });
      expect(await prisma.jobPerson.count()).toBe(0);
    });

    it('replaces a list that is sent, and keeps the other one', async () => {
      const { body: job } = await user.add(fullJob).expect(201);
      const applyMethods = [
        { type: 'WHATSAPP', value: '+91 98765 43210', note: null },
      ];

      const { body } = await user.update(job.id, { applyMethods }).expect(200);

      expect(body.applyMethods).toEqual(applyMethods);
      expect(body.people).toEqual(fullJob.people);
      expect(await prisma.jobApplyMethod.count()).toBe(1);
    });

    it.each([
      [{ experienceMin: 4 }, 'experienceMax'],
      [{ nextStep: '' }, 'nextStep'],
      [{ title: '' }, 'title'],
    ])('rejects the edit %j and changes nothing', async (body, field) => {
      const { body: job } = await user.add(fullJob).expect(201);

      const response = await user.update(job.id, body).expect(400);

      expect(response.body.message).toEqual([
        expect.stringMatching(new RegExp(`^${field}: `)),
      ]);
      expect((await user.get(job.id)).body).toEqual(job);
    });

    it('deletes a job', async () => {
      const { body } = await user.add().expect(201);

      await user.remove(body.id).expect(204);

      await user.get(body.id).expect(404);
      await user.remove(body.id).expect(404);
    });

    it("answers 404 for another user's job, and doesn't change it", async () => {
      const { body: job } = await user.add().expect(201);
      const other = await signIn('other@example.com');

      await other.get(job.id).expect(404);
      await other.update(job.id, { title: 'Mine now' }).expect(404);
      await other.setStatus(job.id, 'APPLIED').expect(404);
      await other.remove(job.id).expect(404);
      expect((await other.list().expect(200)).body.total).toBe(0);

      expect((await user.get(job.id).expect(200)).body).toEqual(job);
    });
  });

  describe('validation', () => {
    it.each([
      ['a blank title', { title: '  ' }, 'title'],
      ['a missing today', { today: undefined }, 'today'],
      ['a day that does not exist', { deadline: '2026-02-30' }, 'deadline'],
      [
        'a reversed experience range',
        { experienceMin: 5, experienceMax: 2 },
        'experienceMax',
      ],
      ['a next step date alone', { nextStepDate: '2026-12-30' }, 'nextStep'],
      ['an unknown field', { userId: 'someone' }, 'body'],
      ['a character Postgres cannot store', { notes: 'a\0b' }, 'notes'],
    ])('rejects %s', async (_name, body, field) => {
      const response = await user.add(body).expect(400);

      expect(response.body.message).toEqual([
        expect.stringMatching(new RegExp(`^${field}: `)),
      ]);
      expect(await prisma.job.count()).toBe(0);
    });

    it.each([
      'javascript:alert(1)',
      'JavaScript:alert(1)//https://example.com',
      'data:text/html,hi',
      'ftp://example.com/job',
      'example.com/job',
      'https://',
    ])('rejects %j as a link anywhere', async (link) => {
      const bodies = [
        { postUrl: link },
        { applyMethods: [{ type: 'LINK', value: link }] },
        { applyMethods: [{ type: 'DM', value: link }] },
        { applyMethods: [{ type: 'WHATSAPP', value: link }] },
        { people: [{ name: 'Priya', profileUrl: link }] },
      ];
      for (const body of bodies) await user.add(body).expect(400);
    });

    it.each([
      ['LINK', 'http://example.com/apply'],
      ['EMAIL', 'hr@example.com'],
      ['DM', '@priya'],
      ['DM', 'https://example.com/in/priya'],
      ['WHATSAPP', 'https://wa.me/919876543210'],
      ['PHONE', '(080) 1234-5678'],
      ['OTHER', 'Walk-in: Monday, 10 am'],
    ])('accepts a %s of %j', async (type, value) => {
      await user.add({ applyMethods: [{ type, value }] }).expect(201);
    });

    it.each([
      ['EMAIL', 'not an email'],
      ['PHONE', 'call me'],
      ['WHATSAPP', 'priya'],
    ])('rejects a %s of %j', async (type, value) => {
      const response = await user
        .add({ applyMethods: [{ type, value }] })
        .expect(400);
      expect(response.body.message[0]).toMatch(/^applyMethods\.0\.value: /);
    });
  });

  describe('status', () => {
    it('adds one history row per change, and none if nothing changed', async () => {
      const { body: job } = await user.add().expect(201);

      await user.setStatus(job.id, 'APPLIED').expect(200);
      await user.setStatus(job.id, 'APPLIED').expect(200);
      await user
        .update(job.id, { title: 'Edited', status: 'APPLIED' })
        .expect(200);
      await user.update(job.id, { title: 'Edited again' }).expect(200);
      const { body } = await user
        .update(job.id, { status: 'INTERVIEWING' })
        .expect(200);

      expect(history(body)).toEqual([
        [null, 'SAVED'],
        ['SAVED', 'APPLIED'],
        ['APPLIED', 'INTERVIEWING'],
      ]);
    });

    it('adds one row when the same change is sent several times at once', async () => {
      const { body: job } = await user.add().expect(201);

      const responses = await Promise.all(
        Array.from({ length: 5 }, () => user.setStatus(job.id, 'OFFER')),
      );

      expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      const { body } = await user.get(job.id);
      expect(history(body)).toEqual([
        [null, 'SAVED'],
        ['SAVED', 'OFFER'],
      ]);
    });

    it("fills in the browser's date and a follow-up when applied", async () => {
      const expected = {
        appliedDate: TODAY,
        nextStep: 'Follow up',
        nextStepDate: addDays(TODAY, 5),
      };
      const { body: job } = await user.add().expect(201);

      const changed = await user.setStatus(job.id, 'APPLIED').expect(200);
      const added = await user.add({ status: 'APPLIED' }).expect(201);

      expect(changed.body).toMatchObject(expected);
      expect(added.body).toMatchObject(expected);
    });

    it('changes only the status when the job has a next step', async () => {
      const { body: job } = await user.add(fullJob).expect(201);

      const { body } = await user.setStatus(job.id, 'APPLIED').expect(200);

      expect(body).toMatchObject({
        ...fullJob,
        status: 'APPLIED',
        appliedDate: TODAY,
      });
    });

    it('allows a move from any status to any other', async () => {
      // On purpose: people misclick, and rejected or closed jobs do reopen.
      const { body: job } = await user.add().expect(201);
      const moves = jobStatusSchema.options.flatMap((from) =>
        jobStatusSchema.options
          .filter((to) => to !== from)
          .flatMap((to) => [from, to]),
      );

      for (const status of moves) {
        const { body } = await user.setStatus(job.id, status).expect(200);
        expect(body.status).toBe(status);
      }
    });

    it("refuses a today that can't be right, and changes nothing", async () => {
      const { body: job } = await user.add().expect(201);
      const today = addDays(TODAY, -30);

      const responses = [
        await user.add({ today }),
        await user.update(job.id, { status: 'APPLIED', today }),
        await user.setStatus(job.id, 'APPLIED', today),
      ];

      for (const { status, body } of responses) {
        expect(status).toBe(400);
        expect(body.message).toMatch(/date looks wrong/);
      }
      expect((await user.get(job.id).expect(200)).body).toEqual(job);
      expect(await prisma.job.count()).toBe(1);
    });

    it('rejects an unknown status', async () => {
      const { body: job } = await user.add().expect(201);
      await user.setStatus(job.id, 'HIRED').expect(400);
    });
  });

  describe('list', () => {
    const titles = (body: JobListResponse) => body.items.map((j) => j.title);

    beforeEach(async () => {
      const jobs = [
        {
          title: 'Backend Engineer',
          company: 'Acme',
          location: 'Pune',
          source: 'LINKEDIN',
          workMode: 'REMOTE',
          jobType: 'FULL_TIME',
          nextStep: 'Call',
          nextStepDate: '2026-12-28',
          applyMethods: [
            { type: 'EMAIL', value: 'a@example.com' },
            { type: 'LINK', value: 'https://example.com' },
          ],
        },
        {
          title: 'Frontend Engineer',
          company: 'Beta 100%',
          source: 'NAUKRI',
          status: 'OFFER',
          nextStep: 'Reply',
          nextStepDate: '2026-12-29',
          applyMethods: [{ type: 'PHONE', value: '9876543210' }],
        },
        { title: 'Data Analyst', company: 'Acme 1000', status: 'REJECTED' },
      ];
      for (const job of jobs) await user.add(job).expect(201);
    });

    it('returns the newest first, without the long fields', async () => {
      const { body } = await user.list().expect(200);

      expect(jobListSchema.strict().parse(body)).toMatchObject({
        total: 3,
        page: 1,
        pageSize: 20,
      });
      expect(titles(body)).toEqual([
        'Data Analyst',
        'Frontend Engineer',
        'Backend Engineer',
      ]);
      expect(body.items[0]).not.toHaveProperty('description');
      expect(body.items[2].applyMethods).toHaveLength(2);
    });

    it.each([
      [{ q: 'ENGINEER' }, ['Backend Engineer', 'Frontend Engineer']],
      [{ q: 'acme  backend' }, ['Backend Engineer']],
      [{ q: 'pune' }, ['Backend Engineer']],
      [{ q: '100%' }, ['Frontend Engineer']],
      [{ q: '_' }, []],
      [{ q: '\\' }, []],
      [{ status: 'OFFER,REJECTED' }, ['Data Analyst', 'Frontend Engineer']],
      [
        { status: ['SAVED', 'OFFER'] },
        ['Backend Engineer', 'Frontend Engineer'],
      ],
      [{ source: 'NAUKRI' }, ['Frontend Engineer']],
      [{ workMode: 'REMOTE' }, ['Backend Engineer']],
      [{ jobType: 'FULL_TIME' }, ['Backend Engineer']],
      [{ applyMethod: 'EMAIL,LINK' }, ['Backend Engineer']],
      [{ applyMethod: 'PHONE', q: 'backend' }, []],
      [{ dueBy: '2026-12-28' }, ['Backend Engineer']],
      [{ dueBy: '2026-12-29' }, ['Backend Engineer', 'Frontend Engineer']],
      [
        { q: '', status: '', dueBy: '', sort: '', page: '' },
        ['Backend Engineer', 'Data Analyst', 'Frontend Engineer'],
      ],
    ])('filters by %j', async (query, expected) => {
      const { body } = await user.list(query).expect(200);

      expect(titles(body).sort()).toEqual(expected);
      expect(body.total).toBe(expected.length);
    });

    it('filters by who added the job', async () => {
      await prisma.job.updateMany({
        where: { title: 'Data Analyst' },
        data: { addedBy: 'AGENT' },
      });
      const addedBy = async (value: string) =>
        titles((await user.list({ addedBy: value }).expect(200)).body).sort();

      expect(await addedBy('AGENT')).toEqual(['Data Analyst']);
      expect(await addedBy('USER')).toEqual([
        'Backend Engineer',
        'Frontend Engineer',
      ]);
      expect(await addedBy('USER,AGENT')).toHaveLength(3);
      await user.list({ addedBy: 'BOT' }).expect(400);
    });

    it('sorts, with jobs that have no value last', async () => {
      const sorted = async (sort: string, order: string) =>
        titles((await user.list({ sort, order }).expect(200)).body);
      const [backend, frontend, data] = [
        'Backend Engineer',
        'Frontend Engineer',
        'Data Analyst',
      ];

      expect(await sorted('title', 'asc')).toEqual([backend, data, frontend]);
      expect(await sorted('status', 'asc')).toEqual([backend, frontend, data]);
      expect(await sorted('nextStepDate', 'asc')).toEqual([
        backend,
        frontend,
        data,
      ]);
      expect(await sorted('nextStepDate', 'desc')).toEqual([
        frontend,
        backend,
        data,
      ]);
    });

    it('ignores capitals when sorting by title or company', async () => {
      await user.add({ title: 'iOS Developer', company: 'apple' }).expect(201);

      const byTitle = await user.list({ sort: 'title', order: 'asc' });
      const byCompany = await user.list({ sort: 'company', order: 'asc' });

      expect(titles(byTitle.body).at(-1)).toBe('iOS Developer');
      const { items } = byCompany.body as JobListResponse;
      expect(items.map((job) => job.company)).toEqual([
        'Acme',
        'Acme 1000',
        'apple',
        'Beta 100%',
      ]);
    });

    it('splits the list into pages', async () => {
      const page = async (number: number) =>
        (await user.list({ page: number, pageSize: 2 }).expect(200)).body;

      expect(titles(await page(1))).toEqual([
        'Data Analyst',
        'Frontend Engineer',
      ]);
      expect(await page(2)).toMatchObject({ total: 3, page: 2 });
      expect(titles(await page(2))).toEqual(['Backend Engineer']);
      expect(titles(await page(3))).toEqual([]);
    });

    it.each([
      { status: 'HIRED' },
      { sort: 'userId' },
      { page: 0 },
      { pageSize: 101 },
      { dueBy: 'today' },
    ])('rejects %j', async (query) => {
      await user.list(query).expect(400);
    });
  });
});
