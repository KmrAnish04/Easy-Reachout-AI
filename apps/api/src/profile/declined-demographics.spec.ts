import { withDeclined } from './declined-demographics';

describe('withDeclined', () => {
  it('clears the answer of a field that is declined', () => {
    expect(
      withDeclined({ declinedDemographics: ['GENDER', 'VETERAN'] }, []),
    ).toEqual({
      gender: null,
      isVeteran: null,
      declinedDemographics: ['GENDER', 'VETERAN'],
    });
  });

  it.each([{ isVeteran: false }, { isVeteran: null }])(
    'no longer declines a field that is sent as %j',
    (changes) => {
      expect(withDeclined(changes, ['GENDER', 'VETERAN'])).toEqual({
        ...changes,
        gender: null,
        declinedDemographics: ['GENDER'],
      });
    },
  );

  it('uses the new list instead of the saved one when both are there', () => {
    expect(
      withDeclined({ gender: 'Woman', declinedDemographics: ['ETHNICITY'] }, [
        'GENDER',
        'PRONOUNS',
      ]),
    ).toEqual({
      gender: 'Woman',
      ethnicity: null,
      declinedDemographics: ['ETHNICITY'],
    });
  });

  it('keeps what was declined when other fields change', () => {
    expect(withDeclined({ gender: 'Woman' }, ['ETHNICITY'])).toEqual({
      gender: 'Woman',
      ethnicity: null,
      declinedDemographics: ['ETHNICITY'],
    });
  });
});
