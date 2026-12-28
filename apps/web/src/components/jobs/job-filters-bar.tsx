'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react';
import type { JobSort } from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  ADDED_BY_LABELS,
  APPLY_METHOD_DISPLAY,
  JOB_SOURCE_DISPLAY,
  JOB_STATUS_DISPLAY,
  JOB_TYPE_LABELS,
  labelsOf,
  WORK_MODE_LABELS,
} from '@/lib/job-display';
import { hasFilters, NO_FILTERS, type JobFilters } from '@/lib/job-filters';

const STATUS_LABELS = labelsOf(JOB_STATUS_DISPLAY);
const SOURCE_LABELS = labelsOf(JOB_SOURCE_DISPLAY);
const APPLY_METHOD_LABELS = labelsOf(APPLY_METHOD_DISPLAY);

const SORTS: { sort: JobSort; order: 'asc' | 'desc'; label: string }[] = [
  { sort: 'createdAt', order: 'desc', label: 'Newest first' },
  { sort: 'createdAt', order: 'asc', label: 'Oldest first' },
  { sort: 'nextStepDate', order: 'asc', label: 'Next step, soonest first' },
  { sort: 'deadline', order: 'asc', label: 'Deadline, soonest first' },
  { sort: 'appliedDate', order: 'desc', label: 'Applied, latest first' },
  { sort: 'status', order: 'asc', label: 'Status' },
  { sort: 'title', order: 'asc', label: 'Title, A to Z' },
  { sort: 'company', order: 'asc', label: 'Company, A to Z' },
];

interface JobFiltersBarProps {
  filters: JobFilters;
  onChange: (changes: Partial<JobFilters>) => void;
}

export function JobFiltersBar({ filters, onChange }: JobFiltersBarProps) {
  const sortIndex = SORTS.findIndex(
    ({ sort, order }) => sort === filters.sort && order === filters.order,
  );

  return (
    <div role="search" aria-label="Jobs" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchBox value={filters.q} onSearch={(q) => onChange({ q })} />
        <NativeSelect
          aria-label="Sort by"
          className="w-full shrink-0 sm:w-fit"
          value={sortIndex}
          onChange={(e) => {
            const { sort, order } = SORTS[Number(e.target.value)];
            onChange({ sort, order });
          }}
        >
          {sortIndex === -1 && (
            // The address can hold a sort that isn't in the list.
            <NativeSelectOption value={-1}>Other</NativeSelectOption>
          )}
          {SORTS.map(({ label }, index) => (
            <NativeSelectOption key={label} value={index}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-wrap gap-2">
        <FilterMenu
          label="Status"
          options={STATUS_LABELS}
          selected={filters.status}
          onChange={(status) => onChange({ status })}
        />
        <FilterMenu
          label="Source"
          options={SOURCE_LABELS}
          selected={filters.source}
          onChange={(source) => onChange({ source })}
        />
        <FilterMenu
          label="Way to apply"
          options={APPLY_METHOD_LABELS}
          selected={filters.applyMethod}
          onChange={(applyMethod) => onChange({ applyMethod })}
        />
        <FilterMenu
          label="Work mode"
          options={WORK_MODE_LABELS}
          selected={filters.workMode}
          onChange={(workMode) => onChange({ workMode })}
        />
        <FilterMenu
          label="Job type"
          options={JOB_TYPE_LABELS}
          selected={filters.jobType}
          onChange={(jobType) => onChange({ jobType })}
        />
        <FilterMenu
          label="Added by"
          options={ADDED_BY_LABELS}
          selected={filters.addedBy}
          onChange={(addedBy) => onChange({ addedBy })}
        />
        {hasFilters(filters) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange(NO_FILTERS)}
          >
            <XIcon data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}

const SEARCH_DELAY_MS = 300;

/** Searches once typing stops, or at once on Enter or when leaving the box. */
function SearchBox({
  value,
  onSearch,
}: {
  value: string;
  onSearch: (q: string) => void;
}) {
  const [text, setText] = useState(value);
  const searched = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // The search changed elsewhere, such as with "Clear filters".
  useEffect(() => {
    if (value === searched.current) return;
    clearTimeout(timer.current);
    searched.current = value;
    setText(value);
  }, [value]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (typed: string) => {
    clearTimeout(timer.current);
    const q = typed.trim();
    if (q === searched.current) return;
    searched.current = q;
    onSearch(q);
  };

  return (
    <InputGroup>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label="Search jobs"
        placeholder="Search title, company or location"
        maxLength={100}
        value={text}
        onChange={(e) => {
          const typed = e.target.value;
          setText(typed);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(typed), SEARCH_DELAY_MS);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') search(text);
        }}
        onBlur={() => search(text)}
      />
    </InputGroup>
  );
}

function FilterMenu<T extends string>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        {label}
        {selected.length > 0 && (
          <Badge variant="secondary">{selected.length}</Badge>
        )}
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          {(Object.entries(options) as [T, string][]).map(([option, text]) => (
            <DropdownMenuCheckboxItem
              key={option}
              checked={selected.includes(option)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selected, option]
                    : selected.filter((other) => other !== option),
                )
              }
            >
              {text}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
