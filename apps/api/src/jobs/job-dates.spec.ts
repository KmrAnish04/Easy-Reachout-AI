import { isPlausibleToday } from './job-dates';

describe('isPlausibleToday', () => {
  const now = new Date('2027-01-01T00:30:00Z');

  it.each(['2026-12-31', '2027-01-01', '2027-01-02'])('accepts %s', (day) => {
    expect(isPlausibleToday(day, now)).toBe(true);
  });

  it.each(['1900-01-01', '2026-12-30', '2027-01-03', '2199-12-31'])(
    'refuses %s',
    (day) => {
      expect(isPlausibleToday(day, now)).toBe(false);
    },
  );
});
