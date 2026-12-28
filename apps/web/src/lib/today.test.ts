import { getToday } from './today';

describe('getToday', () => {
  it("gives the user's own day, just after midnight and just before", () => {
    expect(getToday(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(getToday(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});
