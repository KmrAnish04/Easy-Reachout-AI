import {
  Field,
  FieldLabel,
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from 'easyreachout-ui';

export const InForm = () => (
  <Field>
    <FieldLabel htmlFor="n-status">Status</FieldLabel>
    <NativeSelect id="n-status" defaultValue="applied" className="w-full">
      <NativeSelectOptGroup label="Open">
        <NativeSelectOption value="saved">Saved</NativeSelectOption>
        <NativeSelectOption value="applied">Applied</NativeSelectOption>
        <NativeSelectOption value="interviewing">
          Interviewing
        </NativeSelectOption>
      </NativeSelectOptGroup>
      <NativeSelectOptGroup label="Done">
        <NativeSelectOption value="offer">Offer</NativeSelectOption>
        <NativeSelectOption value="rejected">Rejected</NativeSelectOption>
      </NativeSelectOptGroup>
    </NativeSelect>
  </Field>
);

export const Filters = () => (
  <div className="flex flex-wrap gap-2">
    <NativeSelect size="sm" aria-label="Filter by source">
      <NativeSelectOption>Any source</NativeSelectOption>
      <NativeSelectOption>LinkedIn</NativeSelectOption>
    </NativeSelect>
    <NativeSelect size="sm" aria-label="Sort by">
      <NativeSelectOption>Newest first</NativeSelectOption>
      <NativeSelectOption>Next step date</NativeSelectOption>
    </NativeSelect>
  </div>
);

export const Disabled = () => (
  <NativeSelect disabled aria-label="Job type">
    <NativeSelectOption>Full-time</NativeSelectOption>
  </NativeSelect>
);
