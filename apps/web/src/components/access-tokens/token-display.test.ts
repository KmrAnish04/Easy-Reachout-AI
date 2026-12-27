import {
  describeDaysLeft,
  describePermissions,
  expiryOf,
} from './token-display';

describe('expiryOf', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 27, 22, 0));
  });
  afterEach(() => jest.useRealTimers());

  const at = (day: number, hour: number) =>
    expiryOf(new Date(2026, 11, day, hour).toISOString());

  it.each([
    ['later today', 23, 0],
    ['tomorrow, only 3 hours away', 25, 1],
    ['31 December, over 4 days away', 4 * 24 + 23, 4],
    ['in 7 days', 7 * 24, 7],
    ['in 8 days', 8 * 24, null],
  ])('%s', (_name, hours, daysLeft) => {
    expect(at(27, hours)).toEqual({ isExpired: false, daysLeft });
  });

  it('is expired from that moment on', () => {
    expect(at(27, 22)).toEqual({ isExpired: true, daysLeft: null });
  });
});

it('puts the days left into words', () => {
  expect([0, 1, 4].map(describeDaysLeft)).toEqual([
    'Expires today',
    'Expires tomorrow',
    'Expires in 4 days',
  ]);
});

it('says what a token may do', () => {
  expect(describePermissions(['jobs:write'])).toBe(
    'Can only add and change jobs',
  );
  expect(describePermissions([])).toBe("Can't do anything");
});
