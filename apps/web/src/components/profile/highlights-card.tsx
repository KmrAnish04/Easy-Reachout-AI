'use client';

import { useRef, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { HighlightRow } from './save-highlights';
import type { FormErrors } from './use-profile-form';

let lastKey = 0;
export const newHighlight = (saved?: {
  id: string;
  text: string;
}): HighlightRow => ({ text: '', ...saved, key: ++lastKey });

/** The path of a row's error. */
export const highlightError = (index: number) => `highlights.${index}`;

interface HighlightsCardProps {
  rows: HighlightRow[];
  errors: FormErrors;
  onChange: (rows: HighlightRow[]) => void;
}

export function HighlightsCard({
  rows,
  errors,
  onChange,
}: HighlightsCardProps) {
  const [addedKey, setAddedKey] = useState<number | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const swap = (index: number, other: number) => {
    const next = [...rows];
    [next[index], next[other]] = [next[other], next[index]];
    onChange(next);
  };

  return (
    <Card role="region" aria-label="Highlights">
      <CardHeader>
        <CardTitle>
          <h2>Highlights</h2>
        </CardTitle>
        <CardDescription>
          One achievement each, with a number if you have one. The resume writer
          picks the ones that fit the job.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.map((row, index) => {
          const name = `highlight ${index + 1}`;
          const error = errors[highlightError(index)];
          return (
            <div key={row.key} className="flex flex-wrap items-start gap-2">
              <Field invalid={!!error} className="min-w-0 flex-[1_1_15rem]">
                <Textarea
                  aria-label={`Highlight ${index + 1}`}
                  value={row.text}
                  autoFocus={row.key === addedKey}
                  onChange={(e) =>
                    onChange(
                      rows.map((other) =>
                        other.key === row.key
                          ? { ...other, text: e.target.value }
                          : other,
                      ),
                    )
                  }
                />
                <FieldError>{error}</FieldError>
              </Field>
              <div className="flex gap-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  data-touch
                  aria-label={`Move ${name} up`}
                  disabled={index === 0}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  data-touch
                  aria-label={`Move ${name} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDownIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  data-touch
                  aria-label={`Delete ${name}`}
                  onClick={() => {
                    onChange(rows.filter((other) => other.key !== row.key));
                    addButton.current?.focus();
                  }}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </div>
          );
        })}
        <Button
          ref={addButton}
          type="button"
          variant="outline"
          data-touch
          className="self-start"
          onClick={() => {
            const row = newHighlight();
            setAddedKey(row.key);
            onChange([...rows, row]);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          {rows.length ? 'Add another highlight' : 'Add highlight'}
        </Button>
      </CardContent>
    </Card>
  );
}
