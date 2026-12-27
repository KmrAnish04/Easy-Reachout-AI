'use client';

import {
  useRef,
  useState,
  type HTMLInputTypeAttribute,
  type ReactNode,
} from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { JobApplyMethodType } from '@easy-reachout-ai/shared';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field';
import {
  APPLY_METHOD_DISPLAY,
  labelsOf,
  PERSON_ROLE_LABELS,
} from '@/lib/job-display';
import { SelectField, TextField } from './form-fields';
import {
  newApplyMethod,
  newPerson,
  type ApplyMethodRow,
  type JobFormErrors,
  type PersonRow,
} from './job-form-values';

const MAX_ROWS = 20;

interface ListProps<Row> {
  rows: Row[];
  errors: JobFormErrors;
  /** `path` is the one field that changed; without it, rows moved. */
  onChange: (rows: Row[], path?: string) => void;
}

interface RowTools<Row> {
  /** The row's path in the form, such as `people.0`. */
  path: string;
  /** Whether it was just added, so its first field takes the focus. */
  isNew: boolean;
  set: (field: keyof Row & string, value: string) => void;
}

function RowsCard<Row extends { key: number }>({
  name,
  title,
  description,
  rowTitle,
  addLabel,
  newRow,
  rows,
  onChange,
  children,
}: Omit<ListProps<Row>, 'errors'> & {
  name: string;
  title: string;
  description: string;
  rowTitle: string;
  addLabel: string;
  newRow: () => Row;
  children: (row: Row, tools: RowTools<Row>) => ReactNode;
}) {
  const [addedKey, setAddedKey] = useState<number | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.map((row, index) => {
          const path = `${name}.${index}`;
          return (
            <FieldSet key={row.key} className="relative rounded-xl border p-4">
              <FieldLegend variant="label" className="float-left mb-0">
                {rowTitle} {index + 1}
              </FieldLegend>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-2.5 right-2.5"
                aria-label={`Remove ${rowTitle.toLowerCase()} ${index + 1}`}
                onClick={() => {
                  onChange(rows.filter((other) => other.key !== row.key));
                  addButton.current?.focus();
                }}
              >
                <Trash2Icon />
              </Button>
              <FieldGroup className="grid gap-5 sm:grid-cols-2">
                {children(row, {
                  path,
                  isNew: row.key === addedKey,
                  set: (field, value) =>
                    onChange(
                      rows.map((other) =>
                        other.key === row.key
                          ? { ...other, [field]: value }
                          : other,
                      ),
                      `${path}.${field}`,
                    ),
                })}
              </FieldGroup>
            </FieldSet>
          );
        })}
        <Button
          ref={addButton}
          type="button"
          variant="outline"
          className="self-start"
          disabled={rows.length >= MAX_ROWS}
          onClick={() => {
            const row = newRow();
            setAddedKey(row.key);
            onChange([...rows, row]);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          {rows.length ? `Add another ${rowTitle.toLowerCase()}` : addLabel}
        </Button>
      </CardContent>
    </Card>
  );
}

const APPLY_METHOD_LABELS = labelsOf(APPLY_METHOD_DISPLAY);

const APPLY_VALUE: Record<
  JobApplyMethodType,
  { label: string; type?: HTMLInputTypeAttribute; placeholder?: string }
> = {
  LINK: { label: 'Link', type: 'url', placeholder: 'https://' },
  EMAIL: { label: 'Email address', type: 'email' },
  DM: { label: 'Profile link or name', placeholder: 'https:// or @name' },
  WHATSAPP: { label: 'Number or chat link', placeholder: '+91 98765 43210' },
  PHONE: { label: 'Phone number', type: 'tel', placeholder: '+91 98765 43210' },
  OTHER: { label: 'How to apply' },
};

export function ApplyMethodsCard({
  rows,
  errors,
  onChange,
}: ListProps<ApplyMethodRow>) {
  return (
    <RowsCard
      name="applyMethods"
      title="Ways to apply"
      description="A job can have several, such as a link and a recruiter's email."
      rowTitle="Way to apply"
      addLabel="Add a way to apply"
      newRow={newApplyMethod}
      rows={rows}
      onChange={onChange}
    >
      {(row, { path, isNew, set }) => (
        <>
          <SelectField
            name={`${path}.type`}
            label="Type"
            value={row.type}
            options={APPLY_METHOD_LABELS}
            onChange={(value) => set('type', value)}
            autoFocus={isNew}
          />
          <TextField
            name={`${path}.value`}
            {...APPLY_VALUE[row.type]}
            value={row.value}
            onChange={(value) => set('value', value)}
            error={errors[`${path}.value`]}
          />
          <TextField
            name={`${path}.note`}
            label="Note"
            placeholder="Put the job ID in the subject"
            value={row.note}
            onChange={(value) => set('note', value)}
            error={errors[`${path}.note`]}
            className="sm:col-span-2"
          />
        </>
      )}
    </RowsCard>
  );
}

export function PeopleCard({ rows, errors, onChange }: ListProps<PersonRow>) {
  return (
    <RowsCard
      name="people"
      title="People"
      description="Recruiters, hiring managers and anyone who can refer you."
      rowTitle="Person"
      addLabel="Add a person"
      newRow={newPerson}
      rows={rows}
      onChange={onChange}
    >
      {(row, { path, isNew, set }) => (
        <>
          <TextField
            name={`${path}.name`}
            label="Name"
            value={row.name}
            onChange={(value) => set('name', value)}
            error={errors[`${path}.name`]}
            autoFocus={isNew}
          />
          <SelectField
            name={`${path}.role`}
            label="Role"
            value={row.role}
            options={PERSON_ROLE_LABELS}
            onChange={(value) => set('role', value)}
          />
          <TextField
            name={`${path}.email`}
            label="Email"
            type="email"
            value={row.email}
            onChange={(value) => set('email', value)}
            error={errors[`${path}.email`]}
          />
          <TextField
            name={`${path}.phone`}
            label="Phone"
            type="tel"
            value={row.phone}
            onChange={(value) => set('phone', value)}
            error={errors[`${path}.phone`]}
          />
          <TextField
            name={`${path}.profileUrl`}
            label="Profile link"
            type="url"
            placeholder="https://"
            value={row.profileUrl}
            onChange={(value) => set('profileUrl', value)}
            error={errors[`${path}.profileUrl`]}
            className="sm:col-span-2"
          />
        </>
      )}
    </RowsCard>
  );
}
