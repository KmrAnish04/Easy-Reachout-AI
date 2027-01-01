import {
  calculateYears,
  findLastUsed,
  isOngoing,
  JobPeriod,
} from './experience-years';

const today = '2026-06-30';

const job = (
  startDate: string | null,
  endDate: string | null,
  other: Partial<JobPeriod> = {},
): JobPeriod => ({
  id: 'job',
  jobType: 'FULL_TIME',
  startDate,
  endDate,
  isCurrent: false,
  ...other,
});
const current = (startDate: string | null, other: Partial<JobPeriod> = {}) =>
  job(startDate, null, { isCurrent: true, ...other });
const internship = { jobType: 'INTERNSHIP' } as const;

const yearsOf = (...jobs: JobPeriod[]) => calculateYears(jobs, today).years;

describe('calculateYears', () => {
  it('counts a job from its first to its last day', () => {
    expect(yearsOf(job('2020-01-01', '2022-12-31'))).toBe(3);
    expect(yearsOf(job('2024-01-01', '2024-06-30'))).toBe(0.5);
    expect(yearsOf(job('2024-01-01', '2024-01-01'))).toBe(0);
  });

  it('counts a current job up to today', () => {
    expect(yearsOf(current('2024-07-01'))).toBe(2);
  });

  it('leaves out the gaps between jobs', () => {
    expect(
      yearsOf(job('2018-01-01', '2018-12-31'), job('2022-01-01', '2022-12-31')),
    ).toBe(2);
  });

  it.each([
    ['partly', job('2021-01-01', '2023-12-31')],
    ['on one day', job('2022-12-31', '2023-12-31')],
    ['not at all, but directly after', job('2023-01-01', '2023-12-31')],
  ])('counts jobs that overlap %s once', (_how, second) => {
    const first = job('2020-01-01', '2022-12-31');
    expect(yearsOf(first, second)).toBe(4);
    expect(yearsOf(second, first)).toBe(4);
  });

  it('counts a job inside a longer one once, and what comes after both', () => {
    expect(
      yearsOf(
        job('2020-01-01', '2023-12-31'),
        job('2021-01-01', '2021-12-31'),
        job('2023-01-01', '2024-12-31'),
      ),
    ).toBe(5);
  });

  it('counts two current jobs once', () => {
    expect(yearsOf(current('2024-07-01'), current('2025-07-01'))).toBe(2);
  });

  it('counts internships on their own, also during another job', () => {
    expect(
      calculateYears(
        [
          job('2022-01-01', '2022-12-31', internship),
          job('2022-07-01', '2024-06-30'),
        ],
        today,
      ),
    ).toEqual({ years: 2, internshipYears: 1, jobsMissingDates: [] });
  });

  it('gives 0 years to someone who only had internships', () => {
    expect(
      calculateYears([job('2022-01-01', '2022-12-31', internship)], today),
    ).toEqual({ years: 0, internshipYears: 1, jobsMissingDates: [] });
  });

  it('counts a job of an unknown type as a normal job', () => {
    expect(yearsOf(job('2020-01-01', '2020-12-31', { jobType: null }))).toBe(1);
  });

  it('counts only the past of a job that ends or starts later', () => {
    expect(yearsOf(job('2024-07-01', '2026-12-31'))).toBe(2);
    expect(yearsOf(job('2026-08-01', '2027-07-31'))).toBe(0);
    expect(yearsOf(current('2026-08-01'))).toBe(0);
  });

  it('doesn’t let a job that starts later hide another', () => {
    expect(yearsOf(current('2026-08-01'), current('2024-07-01'))).toBe(2);
  });

  it('doesn’t know the years without jobs', () => {
    expect(calculateYears([], today)).toEqual({
      years: null,
      internshipYears: null,
      jobsMissingDates: [],
    });
  });

  it.each([
    ['start', job(null, '2024-01-01', { id: 'undated' })],
    ['end', job('2024-01-01', null, { id: 'undated' })],
    ['start, though current', current(null, { id: 'undated' })],
  ])('names a job with no %s date instead of guessing', (_what, undated) => {
    expect(calculateYears([undated], today)).toEqual({
      years: null,
      internshipYears: 0,
      jobsMissingDates: ['undated'],
    });
    expect(
      calculateYears([undated, job('2020-01-01', '2020-12-31')], today),
    ).toEqual({ years: 1, internshipYears: 0, jobsMissingDates: ['undated'] });
  });
});

describe('isOngoing', () => {
  it.each([
    ['a current job', current('2024-01-01'), true],
    ['a current job with no start date', current(null), true],
    ['a current job that starts later', current('2026-07-01'), false],
    ['a job whose last day is later', job('2024-01-01', '2026-07-31'), true],
    ['a job whose last day is today', job('2024-01-01', today), true],
    ['a job that ended yesterday', job('2024-01-01', '2026-06-29'), false],
    ['a job with no end date', job('2024-01-01', null), false],
  ])('knows about %s', (_what, period, expected) => {
    expect(isOngoing(period, today)).toBe(expected);
  });
});

describe('findLastUsed', () => {
  it('gives the latest end', () => {
    expect(
      findLastUsed(
        [job('2020-01-01', '2024-05-31'), job('2022-01-01', '2023-01-31')],
        today,
      ),
    ).toBe('2024-05-31');
  });

  it('gives today for something ongoing', () => {
    expect(
      findLastUsed([job('2020-01-01', '2024-05-31'), current(null)], today),
    ).toBe(today);
  });

  it('gives null when no end is known, or it hasn’t started', () => {
    expect(findLastUsed([], today)).toBeNull();
    expect(
      findLastUsed(
        [job('2024-01-01', null), job('2026-08-01', '2026-09-30')],
        today,
      ),
    ).toBeNull();
  });
});
