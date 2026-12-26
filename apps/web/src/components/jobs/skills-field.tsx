'use client';

import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { fieldId } from './form-fields';

interface SkillsFieldProps {
  skills: string[];
  onChange: (skills: string[]) => void;
  error?: string;
}

/** Adds the skills in `text`, separated by commas or lines, without repeats. */
function withSkills(skills: string[], text: string): string[] {
  const result = [...skills];
  for (const part of text.split(/[,\r\n]/)) {
    const skill = part.trim();
    const isNew = !result.some(
      (other) => other.toLowerCase() === skill.toLowerCase(),
    );
    if (skill && isNew) result.push(skill);
  }
  return result;
}

export function SkillsField({ skills, onChange, error }: SkillsFieldProps) {
  const [draft, setDraft] = useState('');

  const add = (text: string) => {
    setDraft('');
    const next = withSkills(skills, text);
    if (next.length > skills.length) onChange(next);
  };

  return (
    <Field invalid={!!error} className="sm:col-span-2">
      <FieldLabel htmlFor={fieldId('skills')}>Skills</FieldLabel>
      {skills.length > 0 && (
        <ul aria-label="Added skills" className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill} className="max-w-full">
              <Badge variant="secondary" className="h-7 max-w-full pr-0.5">
                <span className="truncate">{skill}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${skill}`}
                  onClick={() => {
                    onChange(skills.filter((other) => other !== skill));
                    document.getElementById(fieldId('skills'))?.focus();
                  }}
                >
                  <XIcon />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={fieldId('skills')}
        value={draft}
        onChange={(e) => {
          const text = e.target.value;
          if (text.includes(',')) add(text);
          else setDraft(text);
        }}
        onPaste={(e) => {
          // The input would join the lines of a pasted list into one skill.
          const text = e.clipboardData.getData('text');
          if (!/[\r\n]/.test(text.trim())) return;
          e.preventDefault();
          add(`${draft}\n${text}`);
        }}
        onKeyDown={(e) => {
          // While composing, Enter picks a word from the keyboard's list.
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') {
            // Enter would otherwise save the form.
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && skills.length) {
            onChange(skills.slice(0, -1));
          }
        }}
        // So a skill that was typed but not entered is still saved.
        onBlur={() => add(draft)}
      />
      <FieldDescription>
        Press Enter or comma after each skill.
      </FieldDescription>
      <FieldError>{error}</FieldError>
    </Field>
  );
}
