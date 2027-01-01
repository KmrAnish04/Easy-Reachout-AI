import { profileFactSchemas } from '@easy-reachout-ai/shared';
import { findUnanswered } from './unanswered';

describe('findUnanswered', () => {
  it('names every field of an empty section', () => {
    const contact = profileFactSchemas.contact.parse({});
    expect(findUnanswered(contact)).toEqual({
      answered: 0,
      missing: Object.keys(contact),
    });
  });

  it('takes "no" and 0 as answers, but not an empty list', () => {
    const preferences = profileFactSchemas.preferences.parse({
      willingToRelocate: false,
      noticePeriodDays: 0,
      cities: ['Pune'],
    });
    const { answered, missing } = findUnanswered(preferences);
    expect(answered).toBe(3);
    expect(missing).toContain('jobTypes');
    expect(missing).not.toContain('willingToRelocate');
    expect(missing).not.toContain('noticePeriodDays');
    expect(missing).not.toContain('cities');
  });

  it('never asks for the details of an answer', () => {
    expect(findUnanswered(profileFactSchemas.screening.parse({}))).toEqual({
      answered: 0,
      missing: [
        'isOver18',
        'hasNonCompete',
        'isGovernmentOfficial',
        'acceptsBackgroundCheck',
        'hasDrivingLicence',
        'hasSecurityClearance',
      ],
    });
  });

  it('takes "prefer not to say" as an answer', () => {
    const demographics = profileFactSchemas.demographics.parse({
      gender: 'Woman',
      isVeteran: false,
      declinedDemographics: ['DATE_OF_BIRTH', 'DISABILITY'],
    });
    expect(findUnanswered(demographics)).toEqual({
      answered: 4,
      missing: ['pronouns', 'ethnicity', 'orientation'],
    });
  });
});
