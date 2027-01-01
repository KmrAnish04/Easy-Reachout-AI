import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import {
  NewProfileEntry,
  profileEntryFields,
  ProfileListSection,
} from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

type Section = ProfileListSection;
type Entry = { id: string } & Record<string, unknown>;
const sections = Object.keys(profileEntryFields) as Section[];

/** An entry with every field answered. */
const full: NewProfileEntry = {
  links: { type: 'OTHER', label: 'Blog', url: 'https://asha.dev/Blog' },
  target_roles: {
    title: 'Backend Engineer',
    headline: 'Node.js and Postgres',
    summary: 'Builds APIs.\nLikes SQL.',
  },
  skills: {
    name: 'TypeScript',
    category: 'LANGUAGE',
    level: 'ADVANCED',
    yearsOverride: 2.5,
    experienceIds: [],
    projectIds: [],
  },
  experience: {
    company: 'Acme',
    title: 'Developer',
    jobType: 'FULL_TIME',
    location: 'Pune',
    workMode: 'HYBRID',
    startDate: '2024-03-01',
    endDate: '2025-06-30',
    isCurrent: false,
    description: 'Payments team',
    reasonForLeaving: 'Growth',
    skillIds: [],
  },
  projects: {
    name: 'Tracker',
    role: 'Author',
    links: ['https://example.com/a', 'https://example.com/A'],
    startDate: '2025-01-01',
    endDate: '2025-02-01',
    isCurrent: false,
    description: 'Tracks jobs',
    skillIds: [],
  },
  education: {
    level: 'BACHELORS',
    school: 'GNA University',
    degree: 'B.Tech',
    field: 'Computer Science',
    startDate: '2019-08-01',
    endDate: '2023-06-30',
    grade: '8.4',
    gradeScale: '10',
  },
  certifications: {
    name: 'CKA',
    issuer: 'CNCF',
    issuedDate: '2025-05-01',
    expiryDate: '2027-05-01',
    credentialId: 'LF-123',
    url: 'https://example.com/cka',
  },
  achievements: {
    type: 'TALK',
    title: 'Queues in Postgres',
    organization: 'PgConf',
    date: '2025-11-20',
    url: 'https://example.com/talk',
    description: 'A 30-minute talk',
  },
  languages: { name: 'Hindi', level: 'NATIVE' },
  work_authorization: {
    country: 'IN',
    status: 'VISA',
    visaType: 'Employment',
    expiryDate: '2028-01-31',
    needsSponsorshipNow: false,
    needsSponsorshipLater: true,
  },
  saved_answers: { question: 'Why are you leaving?', answer: 'Growth' },
  references: {
    name: 'Ravi',
    relationship: 'Manager',
    company: 'Acme',
    email: 'Ravi@example.com',
    phone: '+91 98765 43210',
  },
};

/** The required fields only, with other values than above. */
const minimal: { [S in Section]: Partial<NewProfileEntry[S]> } = {
  links: { type: 'GITHUB', url: 'https://github.com/asha' },
  target_roles: { title: 'DevOps Engineer' },
  skills: { name: 'Docker' },
  experience: { company: 'Globex', title: 'Intern' },
  projects: { name: 'Blog' },
  education: { school: 'City School' },
  certifications: { name: 'AWS SAA' },
  achievements: { type: 'AWARD', title: 'Hackathon' },
  languages: { name: 'English' },
  work_authorization: { country: 'DE' },
  saved_answers: { question: 'Notice?', answer: '30 days' },
  references: { name: 'Meera' },
};

/** What the fields that aren't answered look like. */
const empty = (section: Section): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(full[section]).map(([field, value]) => [
      field,
      Array.isArray(value) ? [] : field === 'isCurrent' ? false : null,
    ]),
  );

const hasHighlights = (section: Section) =>
  section === 'experience' || section === 'projects';

/** The entry that adding or editing one should return. */
const saved = (section: Section, fields: object, id: unknown = 'any') => ({
  ...empty(section),
  ...fields,
  id: id === 'any' ? expect.any(String) : id,
  ...(hasHighlights(section) && { highlights: [] }),
});

describe('/profile, lists (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let user: Awaited<ReturnType<typeof signIn>>;
  let other: typeof user;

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

    // Signing in is slow, so the tests share two users and clear their lists.
    await prisma.user.deleteMany({});
    user = await signIn('profile@example.com');
    other = await signIn('other@example.com');
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await prisma.$transaction([
      prisma.userLink.deleteMany(),
      prisma.userTargetRole.deleteMany(),
      prisma.userSkill.deleteMany(),
      prisma.userExperience.deleteMany(),
      prisma.userProject.deleteMany(),
      prisma.userEducation.deleteMany(),
      prisma.userCertification.deleteMany(),
      prisma.userAchievement.deleteMany(),
      prisma.userLanguage.deleteMany(),
      prisma.userWorkAuthorization.deleteMany(),
      prisma.userSavedAnswer.deleteMany(),
      prisma.userReference.deleteMany(),
    ]);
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
    const send = (
      method: 'get' | 'post' | 'patch' | 'delete',
      path: string,
      body?: object,
    ) => http()[method](`/profile/${path}`).set('Cookie', cookie).send(body);

    return {
      send,
      list: async (section: Section): Promise<Entry[]> =>
        (await send('get', section).expect(200)).body,
      add: async (section: Section, body: object): Promise<Entry> =>
        (await send('post', section, body).expect(201)).body,
      edit: async (path: string, body: object): Promise<Entry> =>
        (await send('patch', path, body).expect(200)).body,
      move: async (path: string, position: number): Promise<Entry[]> =>
        (await send('patch', `${path}/position`, { position }).expect(200))
          .body,
    };
  }

  type User = typeof user;

  /** Adds entries that can't clash: each has its own name or country. */
  const addThree = async (section: Section, owner: User = user) => {
    const third: Partial<Record<Section, object>> = {
      skills: { name: 'Go' },
      languages: { name: 'Tamil' },
      work_authorization: { country: 'US' },
    };
    return [
      await owner.add(section, full[section]),
      await owner.add(section, minimal[section]),
      await owner.add(section, { ...minimal[section], ...third[section] }),
    ];
  };

  const ids = (entries: Entry[]) => entries.map(({ id }) => id);

  describe.each(sections)('%s', (section) => {
    it('requires a signed-in user', async () => {
      await http().get(`/profile/${section}`).expect(401);
      await http().post(`/profile/${section}`).send({}).expect(401);
      await http().patch(`/profile/${section}/x`).send({}).expect(401);
      await http().patch(`/profile/${section}/x/position`).expect(401);
      await http().delete(`/profile/${section}/x`).expect(401);
    });

    it('adds entries at the end, with every field or only the required ones', async () => {
      expect(await user.list(section)).toEqual([]);

      const first = await user.add(section, full[section]);
      const second = await user.add(section, minimal[section]);

      expect(first).toEqual(saved(section, full[section]));
      expect(second).toEqual(saved(section, minimal[section]));
      expect(await user.list(section)).toEqual([first, second]);
      for (const other of sections.filter((name) => name !== section)) {
        expect(await user.list(other)).toEqual([]);
      }
    });

    it('changes only the fields that are sent, in one entry', async () => {
      const [first, second, third] = await addThree(section);

      expect(await user.edit(`${section}/${first.id}`, {})).toEqual(first);
      for (const [field, value] of Object.entries(minimal[section])) {
        // A name or country that another entry has is refused, see below.
        if (field === 'name' || field === 'country') continue;
        first[field] = value;
        expect(
          await user.edit(`${section}/${first.id}`, { [field]: value }),
        ).toEqual(first);
      }

      expect(await user.list(section)).toEqual([first, second, third]);
    });

    it('accepts what it returns, and null clears what isn’t required', async () => {
      const {
        id,
        highlights: _,
        ...entry
      } = await user.add(section, full[section]);
      await user.edit(`${section}/${id}`, entry);
      expect(await user.list(section)).toEqual([
        saved(section, full[section], id),
      ]);

      const required = Object.keys(minimal[section]);
      const kept = Object.fromEntries(
        Object.entries(entry).filter(([field]) => required.includes(field)),
      );
      const cleared = Object.fromEntries(
        Object.keys(entry)
          .filter((field) => !required.includes(field) && field !== 'isCurrent')
          .map((field) => [field, null]),
      );
      expect(await user.edit(`${section}/${id}`, cleared)).toEqual(
        saved(section, kept, id),
      );
    });

    it('needs its required fields, also when editing', async () => {
      const entry = await user.add(section, full[section]);
      const required = Object.keys(minimal[section]);

      const added = await user.send('post', section, {}).expect(400);
      expect(added.body.message).toEqual(
        required.map((field) => `${field}: Required`),
      );
      for (const field of required) {
        for (const nothing of [null, '', ' ']) {
          const { body } = await user
            .send('patch', `${section}/${entry.id}`, { [field]: nothing })
            .expect(400);
          expect(body.message[0]).toMatch(new RegExp(`^${field}: `));
        }
      }
      expect(await user.list(section)).toEqual([entry]);
    });

    it('refuses fields it doesn’t have', async () => {
      const entry = await user.add(section, full[section]);

      for (const extra of [
        { id: 'x' },
        { userId: 'x' },
        { position: 0 },
        { highlights: [] },
      ]) {
        const body = { ...minimal[section], ...extra };
        await user.send('post', section, body).expect(400);
        await user.send('patch', `${section}/${entry.id}`, extra).expect(400);
      }
      expect(await user.list(section)).toEqual([entry]);
    });

    it('deletes one entry, and then adds after the others', async () => {
      const [first, second, third] = await addThree(section);

      await user.send('delete', `${section}/${first.id}`).expect(204);
      expect(await user.list(section)).toEqual([second, third]);
      await user.send('delete', `${section}/${first.id}`).expect(404);

      const last = await user.add(section, full[section]);
      expect(await user.list(section)).toEqual([second, third, last]);
    });

    it('moves one entry', async () => {
      const [a, b, c] = await addThree(section);

      for (const [entry, position, expected] of [
        [c, 0, [c, a, b]],
        [c, 1, [a, c, b]],
        [a, 2, [c, b, a]],
        [c, 99, [b, a, c]],
        [a, 1, [b, a, c]],
      ] as const) {
        const path = `${section}/${entry.id}`;
        expect(await user.move(path, position)).toEqual(expected);
        expect(await user.list(section)).toEqual(expected);
      }

      for (const position of [-1, 0.5, '0', null, undefined]) {
        await user
          .send('patch', `${section}/${a.id}/position`, { position })
          .expect(400);
      }
      expect(await user.list(section)).toEqual([b, a, c]);
    });

    it('answers 404 for another user’s entry, as for a missing one', async () => {
      const [theirs] = await addThree(section, other);
      const theirList = await other.list(section);
      const mine = await user.add(section, full[section]);

      const answers = [];
      for (const id of [theirs.id, 'missing']) {
        const path = `${section}/${id}`;
        answers.push(
          await user.send('patch', path, minimal[section]).expect(404),
          await user
            .send('patch', `${path}/position`, { position: 0 })
            .expect(404),
          await user.send('delete', path).expect(404),
        );
      }

      expect(new Set(answers.map(({ text }) => text)).size).toBe(1);
      expect(await user.list(section)).toEqual([mine]);
      expect(await other.list(section)).toEqual(theirList);
    });
  });

  it('has lists only for the sections that are lists', async () => {
    await user.send('post', 'contact', {}).expect(404);
    await user.send('get', 'nothing').expect(404);
    // Both kinds of sections are reachable.
    await user.send('get', 'contact').expect(200);
  });

  it('keeps every entry in order when several are added and moved at once', async () => {
    const [first] = await addThree('links');

    const responses = await Promise.all([
      ...Array.from({ length: 6 }, () =>
        user.send('post', 'links', minimal.links),
      ),
      user.send('patch', `links/${first.id}/position`, { position: 2 }),
      user.send('patch', `links/${first.id}`, { label: 'Home' }),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([
      ...Array<number>(6).fill(201),
      200,
      200,
    ]);
    const rows = await prisma.userLink.findMany({
      orderBy: { position: 'asc' },
    });
    expect(rows.map(({ position }) => position)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(rows[2]).toMatchObject({ id: first.id, label: 'Home' });
  });

  it('never answers with an error when one entry is edited and deleted at once', async () => {
    for (let round = 0; round < 5; round++) {
      const { id } = await user.add('links', full.links);
      const [edited, deleted] = await Promise.all([
        user.send('patch', `links/${id}`, { label: 'Home' }),
        user.send('delete', `links/${id}`),
      ]);
      expect([200, 404]).toContain(edited.status);
      expect(deleted.status).toBe(204);
    }
    expect(await user.list('links')).toEqual([]);
  });

  describe('no doubles', () => {
    it.each<[Section, object, object]>([
      ['skills', { name: 'TypeScript' }, { name: ' typescript ' }],
      ['languages', { name: 'Hindi' }, { name: 'HINDI' }],
      ['work_authorization', { country: 'GB' }, { country: 'uk' }],
    ])('%s: refuses %j and then %j', async (section, first, same) => {
      const entry = await user.add(section, first);
      const second = await user.add(section, minimal[section]);

      const { body } = await user.send('post', section, same).expect(409);
      expect(body.message).toMatch(/ is already in your profile$/);
      await user.send('patch', `${section}/${second.id}`, same).expect(409);
      expect(await user.list(section)).toEqual([entry, second]);

      // It's the same entry, so this only changes how it's written.
      await user.edit(`${section}/${entry.id}`, same);

      await other.add(section, first);
    });

    it('adds only one when the same skill is sent twice at once', async () => {
      const responses = await Promise.all([
        user.send('post', 'skills', { name: 'Go' }),
        user.send('post', 'skills', { name: 'go' }),
      ]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    });
  });

  describe('dates', () => {
    const start = { startDate: '2024-03-01' };
    const end = { endDate: '2023-03-01' };
    const early = "endDate: Can't be before the start date";
    const current = "endDate: Something current can't have an end date";
    const expiry = "expiryDate: Can't be before the issue date";

    it.each<[Section, object, object, string]>([
      ['experience', start, end, early],
      ['projects', start, end, early],
      ['education', start, end, early],
      ['experience', { isCurrent: true }, end, current],
      ['projects', { isCurrent: true }, end, current],
      [
        'certifications',
        { issuedDate: '2025-05-01' },
        { expiryDate: '2025-04-30' },
        expiry,
      ],
    ])(
      '%s: refuses %j with %j, sent together or one by one',
      async (section, one, two, message) => {
        const both = { ...minimal[section], ...one, ...two };
        const added = await user.send('post', section, both).expect(400);
        expect(added.body.message).toEqual([message]);

        for (const [first, second] of [
          [one, two],
          [two, one],
        ]) {
          const body = { ...minimal[section], ...first };
          const entry = await user.add(section, body);
          const path = `${section}/${entry.id}`;

          const edited = await user.send('patch', path, second).expect(400);
          expect(edited.body.message).toEqual([message]);
          expect(await user.list(section)).toContainEqual(entry);
        }
      },
    );

    it('lets a job end, and become current again', async () => {
      const { id } = await user.add('experience', {
        ...minimal.experience,
        ...start,
        isCurrent: true,
      });

      const ended = { isCurrent: false, endDate: '2024-03-01' };
      expect(await user.edit(`experience/${id}`, ended)).toMatchObject(ended);

      const resumed = { isCurrent: true, endDate: null };
      expect(await user.edit(`experience/${id}`, resumed)).toMatchObject(
        resumed,
      );
    });
  });

  describe('links between skills, jobs and projects', () => {
    let skills: Entry[];
    let job: Entry;
    let project: Entry;

    beforeEach(async () => {
      skills = await addThree('skills');
      const [first, second] = ids(skills);
      job = await user.add('experience', {
        ...full.experience,
        skillIds: [second, first, second],
      });
      project = await user.add('projects', {
        ...full.projects,
        skillIds: [second],
      });
    });

    const uses = async () =>
      (await user.list('skills')).map(({ experienceIds, projectIds }) => ({
        experienceIds,
        projectIds,
      }));
    const none = { experienceIds: [], projectIds: [] };

    it('shows them on both sides, in the order of the lists', async () => {
      expect(job.skillIds).toEqual([skills[0].id, skills[1].id]);
      expect(await uses()).toEqual([
        { experienceIds: [job.id], projectIds: [] },
        { experienceIds: [job.id], projectIds: [project.id] },
        none,
      ]);

      await user.move(`skills/${skills[1].id}`, 0);
      const [{ skillIds }] = await user.list('experience');
      expect(skillIds).toEqual([skills[1].id, skills[0].id]);
    });

    it('can be changed from both sides', async () => {
      const skillIds = [skills[2].id];
      const edited = await user.edit(`experience/${job.id}`, { skillIds });
      expect(edited).toEqual({ ...job, skillIds });

      await user.edit(`skills/${skills[0].id}`, {
        experienceIds: [job.id],
        projectIds: [project.id],
      });
      await user.edit(`skills/${skills[1].id}`, { projectIds: [] });
      const added = await user.add('skills', {
        name: 'Redis',
        projectIds: [project.id],
      });

      expect(await uses()).toEqual([
        { experienceIds: [job.id], projectIds: [project.id] },
        none,
        { experienceIds: [job.id], projectIds: [] },
        { experienceIds: [], projectIds: [project.id] },
      ]);
      expect(await user.list('projects')).toEqual([
        { ...project, skillIds: [skills[0].id, added.id] },
      ]);
    });

    it('survive editing, moving and adding entries', async () => {
      const before = await uses();

      await user.edit(`skills/${skills[1].id}`, { name: 'Podman' });
      await user.edit(`experience/${job.id}`, { title: 'Lead' });
      await user.edit(`projects/${project.id}`, { role: 'Owner' });
      const newJob = await user.add('experience', minimal.experience);
      await user.move(`experience/${newJob.id}`, 0);

      expect(await uses()).toEqual(before);
    });

    it('go away with either side, and leave the other', async () => {
      await user.send('delete', `skills/${skills[0].id}`).expect(204);
      expect(await user.list('experience')).toEqual([
        { ...job, skillIds: [skills[1].id] },
      ]);

      await user.send('delete', `experience/${job.id}`).expect(204);
      expect(await uses()).toEqual([
        { experienceIds: [], projectIds: [project.id] },
        none,
      ]);
    });

    it('answers 404 for another user’s skill, job or project', async () => {
      const theirSkill = await other.add('skills', full.skills);
      const theirJob = await other.add('experience', full.experience);
      const theirProject = await other.add('projects', full.projects);
      const everything = async (owner: User) => [
        await owner.list('skills'),
        await owner.list('experience'),
        await owner.list('projects'),
      ];
      const before = [await everything(user), await everything(other)];

      const mySkill = skills[2].id;
      const cases: [Section, string, object, string][] = [
        [
          'experience',
          job.id,
          { title: 'Lead', skillIds: [mySkill, theirSkill.id] },
          'Skill not found',
        ],
        [
          'projects',
          project.id,
          { role: 'Owner', skillIds: [theirSkill.id] },
          'Skill not found',
        ],
        [
          'skills',
          mySkill,
          { level: 'EXPERT', experienceIds: [theirJob.id] },
          'Job not found',
        ],
        [
          'skills',
          mySkill,
          { level: 'EXPERT', projectIds: [project.id, theirProject.id] },
          'Project not found',
        ],
        ['skills', mySkill, { projectIds: ['missing'] }, 'Project not found'],
      ];
      for (const [section, id, changes, message] of cases) {
        const path = `${section}/${id}`;
        const edited = await user.send('patch', path, changes).expect(404);
        expect(edited.body.message).toBe(message);

        const entry = { ...minimal[section], name: 'New', ...changes };
        if (section === 'experience') delete (entry as { name?: string }).name;
        const added = await user.send('post', section, entry).expect(404);
        expect(added.body.message).toBe(message);
      }

      // Nothing of the refused changes is saved, on either side.
      expect([await everything(user), await everything(other)]).toEqual(before);
    });
  });

  describe.each(['experience', 'projects'] as const)(
    'highlights of %s',
    (section) => {
      let path: string;

      const addParent = async (owner: User = user) =>
        `${section}/${(await owner.add(section, minimal[section])).id}/highlights`;
      const add = async (text: string, to = path, owner: User = user) =>
        (await owner.send('post', to, { text }).expect(201)).body as Entry;
      const highlights = async (owner: User = user) =>
        (await owner.list(section)).map((entry) => entry.highlights);

      beforeEach(async () => {
        path = await addParent();
      });

      it('requires a signed-in user', async () => {
        await http().post(`/profile/${path}`).expect(401);
        await http().patch(`/profile/${path}/x`).expect(401);
        await http().patch(`/profile/${path}/x/position`).expect(401);
        await http().delete(`/profile/${path}/x`).expect(401);
      });

      it('adds, edits, moves and deletes one at a time', async () => {
        const otherPath = await addParent();
        const a = await add(' Cut response time to 120 ms ');
        const b = await add('Led 3 people');
        const elsewhere = await add('Other one', otherPath);

        expect(a).toEqual({
          id: expect.any(String),
          text: 'Cut response time to 120 ms',
        });
        expect(await highlights()).toEqual([[a, b], [elsewhere]]);

        b.text = 'Led 4 people';
        expect(await user.edit(`${path}/${b.id}`, { text: b.text })).toEqual(b);
        expect(await user.move(`${path}/${b.id}`, 0)).toEqual([b, a]);
        expect(await highlights()).toEqual([[b, a], [elsewhere]]);

        await user.send('delete', `${path}/${b.id}`).expect(204);
        const c = await add('New one');
        expect(await highlights()).toEqual([[a, c], [elsewhere]]);
      });

      it('survive editing their job or project, and go away with it', async () => {
        const a = await add('Led 3 people');
        const parent = path.replace('/highlights', '');

        const edited = await user.edit(parent, { description: 'New' });
        expect(edited.highlights).toEqual([a]);

        await user.send('delete', parent).expect(204);
        expect(await prisma.userHighlight.count()).toBe(0);
      });

      it('refuses empty text and other fields', async () => {
        const a = await add('Led 3 people');
        for (const body of [
          {},
          { text: '  ' },
          { text: null },
          { text: 'a'.repeat(1001) },
          { text: 'Fine', experienceId: 'x' },
        ]) {
          await user.send('post', path, body).expect(400);
          await user.send('patch', `${path}/${a.id}`, body).expect(400);
        }
        expect(await highlights()).toEqual([[a]]);
      });

      it('answers 404 unless both the entry and the highlight fit', async () => {
        const theirPath = await addParent(other);
        const theirs = await add('Theirs', theirPath, other);
        const mine = await add('Mine');
        const myOtherPath = await addParent();
        const text = 'Changed';

        await user.send('post', theirPath, { text }).expect(404);
        for (const wrong of [
          `${theirPath}/${theirs.id}`,
          `${theirPath}/${mine.id}`,
          `${path}/${theirs.id}`,
          `${myOtherPath}/${mine.id}`,
          `${path}/missing`,
        ]) {
          await user.send('patch', wrong, { text }).expect(404);
          await user
            .send('patch', `${wrong}/position`, { position: 0 })
            .expect(404);
          await user.send('delete', wrong).expect(404);
        }

        expect(await highlights()).toEqual([[mine], []]);
        expect(await highlights(other)).toEqual([[theirs]]);
      });
    },
  );

  it.each<[Section, object, string]>([
    ['links', { url: 'javascript:alert(1)' }, 'url'],
    ['links', { type: 'BLOG' }, 'type'],
    ['target_roles', { title: 'a'.repeat(201) }, 'title'],
    ['skills', { name: 'Ty\0pe' }, 'name'],
    ['skills', { level: 'GURU' }, 'level'],
    ['skills', { yearsOverride: 1.25 }, 'yearsOverride'],
    ['skills', { yearsOverride: -1 }, 'yearsOverride'],
    ['skills', { yearsOverride: 61 }, 'yearsOverride'],
    ['skills', { experienceIds: 'x' }, 'experienceIds'],
    ['experience', { isCurrent: 'yes' }, 'isCurrent'],
    ['experience', { startDate: '2027-02-30' }, 'startDate'],
    ['experience', { skillIds: [5] }, 'skillIds.0'],
    ['projects', { links: ['example.com'] }, 'links.0'],
    ['certifications', { url: 'example.com' }, 'url'],
    ['achievements', { type: 'MEDAL' }, 'type'],
    ['work_authorization', { country: 'India' }, 'country'],
    [
      'work_authorization',
      { needsSponsorshipNow: 'no' },
      'needsSponsorshipNow',
    ],
    ['references', { email: 'ravi' }, 'email'],
    ['references', { phone: 'call me' }, 'phone'],
  ])('%s: rejects %j and changes nothing', async (section, change, field) => {
    const entry = await user.add(section, full[section]);

    const requests = [
      user.send('patch', `${section}/${entry.id}`, change),
      user.send('post', section, { ...minimal[section], ...change }),
    ];
    for (const response of requests) {
      const { body } = await response.expect(400);
      expect(body.message).toHaveLength(1);
      expect(body.message[0]).toMatch(new RegExp(`^${field}: `));
    }

    expect(await user.list(section)).toEqual([entry]);
  });
});
