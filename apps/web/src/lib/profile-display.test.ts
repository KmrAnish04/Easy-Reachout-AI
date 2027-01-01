import { describePeriod, yearsOf } from './profile-display';

const period = (
  startDate: string | null,
  endDate: string | null,
  isCurrent = false,
) => ({ startDate, endDate, isCurrent });

describe('describePeriod', () => {
  it.each([
    [period('2024-07-01', null, true), 'Jul 2024 to now'],
    [period('2023-01-01', '2024-06-30'), 'Jan 2023 to Jun 2024'],
    [period('2023-01-01', null), 'Jan 2023 to unknown'],
    [period(null, '2016-04-30'), 'Until Apr 2016'],
    [period(null, null, true), 'Current'],
    [period(null, null), ''],
  ])('%j is "%s"', (dates, text) => {
    expect(describePeriod(dates)).toBe(text);
  });
});

describe('yearsOf', () => {
  it.each([
    [period('2024-07-01', null, true), 2.5],
    [period('2023-01-01', '2024-06-30'), 1.5],
    // A last day that is still ahead, as in a notice period.
    [period('2026-01-01', '2027-06-30'), 1],
    [period('2023-01-01', null), null],
    [period(null, '2024-06-30'), null],
    [period('2027-02-01', null, true), null],
  ])('%j is %s', (dates, years) => {
    expect(yearsOf(dates, '2027-01-01')).toBe(years);
  });
});
