import { createJobSchema } from '@easy-reachout-ai/shared';

// The same fields and limits as the web app's form.
const fields = createJobSchema.innerType().omit({ today: true });
const { shape } = fields;

/** A job as an agent fills it in. */
export const jobFields = fields.extend({
  postUrl: shape.postUrl.describe(
    'Full link to the job post. Always give it if there is one: it is how the same job is recognised',
  ),
  source: shape.source.describe('Where the post was found'),
  salary: shape.salary.describe('As the post says it, such as "12-18 LPA"'),
  experienceMin: shape.experienceMin.describe('In years'),
  experienceMax: shape.experienceMax.describe('In years'),
  deadline: shape.deadline.describe('Last day to apply, as YYYY-MM-DD'),
  status: shape.status.describe(
    'APPLIED only if the user says they applied. Then the applied date and a follow-up are filled in',
  ),
  appliedDate: shape.appliedDate.describe('YYYY-MM-DD'),
  nextStepDate: shape.nextStepDate.describe('YYYY-MM-DD. Needs nextStep'),
  applyMethods: shape.applyMethods.describe('Ways to apply, best first'),
  people: shape.people.describe('Contacts for this job'),
});
