import {
  DemographicField,
  demographicFields,
  ProfileFactChanges,
} from '@easy-reachout-ai/shared';

type Changes = ProfileFactChanges['demographics'];

/**
 * An answer and "prefer not to say" can't both be saved, so the last one sent
 * replaces the other. Clearing an answer also takes back "prefer not to say":
 * the field is then not answered.
 */
export function withDeclined(
  changes: Changes,
  savedDeclined: DemographicField[],
): Changes {
  const declinedDemographics =
    changes.declinedDemographics ??
    savedDeclined.filter(
      (field) => changes[demographicFields[field]] === undefined,
    );
  const cleared: Changes = Object.fromEntries(
    declinedDemographics.map((field) => [demographicFields[field], null]),
  );
  return { ...changes, ...cleared, declinedDemographics };
}
