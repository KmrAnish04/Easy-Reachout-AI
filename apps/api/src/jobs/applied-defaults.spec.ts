import { JobTracking, withAppliedDefaults } from './applied-defaults';

describe('withAppliedDefaults', () => {
  const today = '2026-12-28';
  const applied: JobTracking = {
    status: 'APPLIED',
    appliedDate: null,
    nextStep: null,
    nextStepDate: null,
  };

  it.each([null, 'SAVED', 'INTERVIEWING'] as const)(
    'fills in the date and a follow-up when the status was %s',
    (previous) => {
      expect(withAppliedDefaults(applied, previous, today)).toEqual({
        status: 'APPLIED',
        appliedDate: '2026-12-28',
        nextStep: 'Follow up',
        nextStepDate: '2027-01-02',
      });
    },
  );

  it('keeps a date and next step the job already has', () => {
    const job = {
      ...applied,
      appliedDate: '2026-12-01',
      nextStep: 'Call Priya',
    };

    expect(withAppliedDefaults(job, 'SAVED', today)).toEqual(job);
  });

  it('leaves a job that was already applied, or is not applied', () => {
    const saved = { ...applied, status: 'SAVED' as const };

    expect(withAppliedDefaults(applied, 'APPLIED', today)).toEqual(applied);
    expect(withAppliedDefaults(saved, 'APPLIED', today)).toEqual(saved);
  });
});
