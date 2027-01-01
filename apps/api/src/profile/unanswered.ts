import { demographicFields, ProfileFacts } from '@easy-reachout-ai/shared';

/** These only add to another answer, so they are never missing. */
const additions: readonly string[] = [
  'over18Details',
  'nonCompeteDetails',
  'governmentDetails',
  'backgroundCheckDetails',
  'drivingLicenceDetails',
  'securityClearanceDetails',
  'declinedDemographics',
] satisfies (
  keyof ProfileFacts['screening'] | keyof ProfileFacts['demographics']
)[];

/**
 * Names the fields that aren't answered, and never says what is in the others.
 * False, 0 and "prefer not to say" are answers.
 */
export function findUnanswered(facts: ProfileFacts[keyof ProfileFacts]): {
  answered: number;
  missing: string[];
} {
  const declined: string[] =
    'declinedDemographics' in facts
      ? facts.declinedDemographics.map((field) => demographicFields[field])
      : [];
  const questions = Object.entries(facts).filter(
    ([field]) => !additions.includes(field),
  );
  const missing = questions
    .filter(([field, value]) => isEmpty(value) && !declined.includes(field))
    .map(([field]) => field);
  return { answered: questions.length - missing.length, missing };
}

function isEmpty(value: unknown): boolean {
  return value === null || (Array.isArray(value) && value.length === 0);
}
