import { isFollowUpDue, parseJobFilters, toJobQuery } from './job-filters';

const parse = (query: string) => parseJobFilters(new URLSearchParams(query));

describe('job filters', () => {
  it('has nothing in the address when nothing is set', () => {
    expect(toJobQuery(parse(''))).toBe('');
  });

  it('keeps every filter through the address', () => {
    const filters = {
      ...parse(''),
      q: 'node & go',
      status: ['SAVED' as const, 'APPLIED' as const],
      applyMethod: ['EMAIL' as const],
      addedBy: ['AGENT' as const],
      sort: 'title' as const,
      order: 'asc' as const,
      page: 3,
    };
    expect(parse(toJobQuery(filters))).toEqual(filters);
  });

  it('ignores values that are not valid, but keeps the rest', () => {
    expect(
      toJobQuery(parse('status=NOPE&sort=salary&page=-2&source=LINKEDIN')),
    ).toBe('source=LINKEDIN');
  });
});

describe('isFollowUpDue', () => {
  const today = '2026-12-26';
  it.each([
    ['2026-12-25', 'APPLIED', true],
    ['2026-12-26', 'SAVED', true],
    ['2026-12-27', 'APPLIED', false],
    ['2026-12-25', 'REJECTED', false],
    [null, 'APPLIED', false],
  ] as const)('%s and %s gives %s', (nextStepDate, status, expected) => {
    expect(isFollowUpDue({ nextStepDate, status }, today)).toBe(expected);
  });
});
