import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { ProfileFacts, profileFactSchemas } from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

type Section = keyof ProfileFacts;
const sections = Object.keys(profileFactSchemas) as Section[];

const notAnswered: ProfileFacts = {
  contact: {
    legalFirstName: null,
    legalLastName: null,
    preferredName: null,
    applicationEmail: null,
    phone: null,
    street: null,
    city: null,
    state: null,
    postalCode: null,
    country: null,
  },
  summary: { headline: null, summary: null },
  preferences: {
    jobTypes: [],
    workModes: [],
    cities: [],
    willingToRelocate: null,
    maxOfficeDays: null,
    maxTravelPercent: null,
    willingToDoShifts: null,
    willingToBeOnCall: null,
    noticePeriodDays: null,
    lastWorkingDay: null,
    earliestStart: null,
    companiesToAvoid: [],
  },
  screening: {
    isOver18: null,
    over18Details: null,
    hasNonCompete: null,
    nonCompeteDetails: null,
    isGovernmentOfficial: null,
    governmentDetails: null,
    acceptsBackgroundCheck: null,
    backgroundCheckDetails: null,
    hasDrivingLicence: null,
    drivingLicenceDetails: null,
    hasSecurityClearance: null,
    securityClearanceDetails: null,
  },
  pay: {
    currentFixedPay: null,
    currentVariablePay: null,
    expectedPay: null,
    minimumPay: null,
    payCurrency: null,
    payPeriod: null,
  },
  demographics: {
    dateOfBirth: null,
    gender: null,
    pronouns: null,
    ethnicity: null,
    isVeteran: null,
    hasDisability: null,
    orientation: null,
    declinedDemographics: [],
  },
};

const answered: ProfileFacts = {
  contact: {
    legalFirstName: 'Asha',
    legalLastName: 'Verma',
    preferredName: 'Ash',
    applicationEmail: 'Asha.Verma@example.com',
    phone: '+91 98765 43210',
    street: '12 MG Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    country: 'IN',
  },
  summary: {
    headline: 'Backend Engineer',
    summary: 'Builds APIs.\nLikes SQL.',
  },
  preferences: {
    jobTypes: ['FULL_TIME', 'CONTRACT'],
    workModes: ['REMOTE'],
    cities: ['Pune', 'Bengaluru'],
    willingToRelocate: true,
    maxOfficeDays: 3,
    maxTravelPercent: 10,
    willingToDoShifts: false,
    willingToBeOnCall: true,
    noticePeriodDays: 30,
    lastWorkingDay: '2027-01-31',
    earliestStart: '2027-02-01',
    companiesToAvoid: ['Acme'],
  },
  screening: {
    isOver18: true,
    over18Details: 'Born in 2001',
    hasNonCompete: false,
    nonCompeteDetails: 'None signed',
    isGovernmentOfficial: false,
    governmentDetails: 'Never',
    acceptsBackgroundCheck: true,
    backgroundCheckDetails: 'Any time',
    hasDrivingLicence: true,
    drivingLicenceDetails: 'LMV',
    hasSecurityClearance: false,
    securityClearanceDetails: 'Never needed one',
  },
  pay: {
    currentFixedPay: 1_200_000,
    currentVariablePay: 150_000.55,
    expectedPay: 1_800_000,
    minimumPay: 999_999_999_999.99,
    payCurrency: 'INR',
    payPeriod: 'YEAR',
  },
  demographics: {
    dateOfBirth: '2001-02-28',
    gender: 'Woman',
    pronouns: 'she/her',
    ethnicity: 'Asian',
    isVeteran: false,
    hasDisability: false,
    orientation: null,
    declinedDemographics: ['ORIENTATION'],
  },
};

describe('/profile, single facts (e2e)', () => {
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
    user = await signIn('profile@example.com');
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
      get: (section: Section) =>
        http().get(`/profile/${section}`).set('Cookie', cookie),
      update: (section: Section, body: object) =>
        http().patch(`/profile/${section}`).set('Cookie', cookie).send(body),
    };
  }

  type User = typeof user;

  const expectSaved = async (expected: ProfileFacts, owner: User = user) => {
    for (const section of sections) {
      const { body } = await owner.get(section).expect(200);
      expect({ [section]: body }).toEqual({ [section]: expected[section] });
    }
  };

  const saveAll = async (owner: User = user) => {
    for (const section of sections) {
      await owner.update(section, answered[section]).expect(200);
    }
  };

  it.each(sections)('%s requires a signed-in user', async (section) => {
    await http().get(`/profile/${section}`).expect(401);
    await http().patch(`/profile/${section}`).send({}).expect(401);
  });

  it('shows a user with no profile that nothing is answered', async () => {
    await expectSaved(notAnswered);

    // Reading doesn't add a row.
    expect(await prisma.userProfile.count()).toBe(0);
    expect(await prisma.userPrivateDetails.count()).toBe(0);
  });

  it.each(sections)(
    '%s: saves every field, and changes no other section',
    async (section) => {
      const { body } = await user
        .update(section, answered[section])
        .expect(200);

      expect(body).toEqual(answered[section]);
      await expectSaved({ ...notAnswered, [section]: answered[section] });
    },
  );

  it.each(sections)('%s: accepts what it returns', async (section) => {
    await user.update(section, notAnswered[section]).expect(200);
    await expectSaved(notAnswered);
  });

  it.each<[Section, object]>([
    ['contact', { city: 'Pune' }],
    ['summary', { headline: 'Platform Engineer' }],
    ['preferences', { maxOfficeDays: 5 }],
    ['screening', { hasDrivingLicence: false }],
    ['pay', { expectedPay: 2_000_000.5 }],
    ['demographics', { pronouns: 'they/them' }],
  ])('%s: changes only the field in %j', async (section, change) => {
    await saveAll();
    const expected = {
      ...answered,
      [section]: { ...answered[section], ...change },
    };

    await user.update(section, change).expect(200);
    await expectSaved(expected);

    await user.update(section, {}).expect(200);
    await expectSaved(expected);
  });

  it.each(sections)('%s: null clears every field', async (section) => {
    await saveAll();
    const allNull = Object.fromEntries(
      Object.keys(answered[section]).map((field) => [field, null]),
    );

    await user.update(section, allNull).expect(200);

    await expectSaved({ ...answered, [section]: notAnswered[section] });
  });

  it('clears a field that is sent as empty text', async () => {
    await saveAll();

    await user.update('contact', { phone: '', city: '  ' }).expect(200);

    const { body } = await user.get('contact');
    expect(body).toEqual({ ...answered.contact, phone: null, city: null });
  });

  it('keeps "no" and 0 apart from "not answered"', async () => {
    const no = {
      preferences: {
        willingToRelocate: false,
        willingToBeOnCall: false,
        maxOfficeDays: 0,
        maxTravelPercent: 0,
        noticePeriodDays: 0,
      },
      screening: { isOver18: false, hasNonCompete: false },
      pay: { currentVariablePay: 0 },
      demographics: { isVeteran: false },
    };
    const noSections = Object.keys(no) as (keyof typeof no)[];
    for (const section of noSections) {
      await user.update(section, no[section]).expect(200);
    }

    // Everything that wasn't sent is still null, not false.
    for (const section of noSections) {
      const { body } = await user.get(section).expect(200);
      expect(body).toEqual({ ...notAnswered[section], ...no[section] });
    }

    await user.update('screening', { isOver18: null }).expect(200);
    expect((await user.get('screening')).body).toEqual({
      ...notAnswered.screening,
      hasNonCompete: false,
    });
  });

  it('never shows or changes another user’s profile', async () => {
    const other = await signIn('other@example.com');
    await saveAll();
    await expectSaved(notAnswered, other);

    await other.update('contact', { city: 'Delhi' }).expect(200);
    await other.update('pay', { expectedPay: 1 }).expect(200);

    await expectSaved(answered);
  });

  it('keeps both changes when a new user saves two sections at once', async () => {
    const responses = await Promise.all([
      user.update('contact', answered.contact),
      user.update('summary', answered.summary),
      user.update('pay', answered.pay),
      user.update('demographics', answered.demographics),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
    await expectSaved({
      ...answered,
      preferences: notAnswered.preferences,
      screening: notAnswered.screening,
    });
  });

  it('tidies codes and repeated entries', async () => {
    const contact = await user.update('contact', { country: ' uk ' });
    expect(contact.body.country).toBe('GB');

    const pay = await user.update('pay', { payCurrency: 'inr' });
    expect(pay.body.payCurrency).toBe('INR');

    const preferences = await user.update('preferences', {
      cities: ['Pune', ' pune ', 'Delhi'],
      jobTypes: ['FULL_TIME', 'FULL_TIME'],
    });
    expect(preferences.body).toMatchObject({
      cities: ['Pune', 'Delhi'],
      jobTypes: ['FULL_TIME'],
    });
  });

  describe('prefer not to say', () => {
    const save = async (body: object) =>
      (await user.update('demographics', body).expect(200)).body;

    it('replaces the answers of the declined fields', async () => {
      await save(answered.demographics);

      expect(
        await save({ declinedDemographics: ['DATE_OF_BIRTH', 'VETERAN'] }),
      ).toEqual({
        ...answered.demographics,
        dateOfBirth: null,
        isVeteran: null,
        declinedDemographics: ['DATE_OF_BIRTH', 'VETERAN'],
      });
    });

    it('is replaced by an answer, or by clearing the field', async () => {
      const declinedDemographics = ['GENDER', 'VETERAN', 'ETHNICITY'];
      await save({ declinedDemographics });

      expect(await save({ isVeteran: false, gender: null })).toEqual({
        ...notAnswered.demographics,
        isVeteran: false,
        declinedDemographics: ['ETHNICITY'],
      });
    });

    it('works when one field is answered and declined at once', async () => {
      for (let round = 0; round < 5; round++) {
        const responses = await Promise.all([
          user.update('demographics', { gender: 'Woman' }),
          user.update('demographics', { declinedDemographics: ['GENDER'] }),
        ]);
        expect(responses.map(({ status }) => status)).toEqual([200, 200]);
      }
    });
  });

  it.each<[Section, object, string]>([
    ['contact', { applicationEmail: 'asha' }, 'applicationEmail'],
    ['contact', { phone: 'call me' }, 'phone'],
    ['contact', { country: 'India' }, 'country'],
    ['contact', { country: 'XX' }, 'country'],
    ['contact', { city: 'a'.repeat(101) }, 'city'],
    ['contact', { city: 'Pu\0ne' }, 'city'],
    ['contact', { city: 5 }, 'city'],
    ['preferences', { jobTypes: ['FOREVER'] }, 'jobTypes.0'],
    ['preferences', { cities: [''] }, 'cities.0'],
    ['preferences', { cities: 'Pune' }, 'cities'],
    ['preferences', { maxOfficeDays: 8 }, 'maxOfficeDays'],
    ['preferences', { maxTravelPercent: 101 }, 'maxTravelPercent'],
    ['preferences', { noticePeriodDays: 1.5 }, 'noticePeriodDays'],
    ['preferences', { lastWorkingDay: '2027-02-30' }, 'lastWorkingDay'],
    ['preferences', { willingToRelocate: 'no' }, 'willingToRelocate'],
    ['screening', { isOver18: 0 }, 'isOver18'],
    ['pay', { expectedPay: -1 }, 'expectedPay'],
    ['pay', { expectedPay: 10.123 }, 'expectedPay'],
    ['pay', { expectedPay: 1_000_000_000_000 }, 'expectedPay'],
    ['pay', { payCurrency: 'ABC' }, 'payCurrency'],
    ['demographics', { dateOfBirth: '2150-01-01' }, 'dateOfBirth'],
    [
      'demographics',
      { gender: 'Woman', declinedDemographics: ['GENDER'] },
      'gender',
    ],
    [
      'demographics',
      { isVeteran: false, declinedDemographics: ['VETERAN'] },
      'isVeteran',
    ],
    // A private field, or one that agents must never be given, isn't let in.
    ['contact', { expectedPay: 1 }, 'body'],
    ['contact', { userId: 'someone-else' }, 'body'],
    ['pay', { passportNumber: 'X123' }, 'body'],
  ])('%s: rejects %j and changes nothing', async (section, change, field) => {
    await saveAll();

    const { body } = await user.update(section, change).expect(400);

    expect(body.message).toHaveLength(1);
    expect(body.message[0]).toMatch(new RegExp(`^${field}: `));
    await expectSaved(answered);
  });
});
