import type { Metadata } from 'next';
import {
  jobApplyMethodTypeSchema,
  jobSourceSchema,
  jobStatusSchema,
} from '@easy-reachout-ai/shared';
import { PlusIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import {
  ApplyMethodIcon,
  JobSourceBadge,
  JobStatusBadge,
} from '@/components/jobs/job-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { APPLY_METHOD_DISPLAY } from '@/lib/job-display';

export const metadata: Metadata = {
  title: 'Style guide | Easy Reachout AI',
  robots: { index: false },
};

const VARIANTS = [
  { variant: 'default', label: 'Default' },
  { variant: 'secondary', label: 'Secondary' },
  { variant: 'outline', label: 'Outline' },
  { variant: 'ghost', label: 'Ghost' },
  { variant: 'destructive', label: 'Destructive' },
  { variant: 'link', label: 'Link' },
] as const;

const SIZES = [
  { size: 'xs', label: 'Extra small' },
  { size: 'sm', label: 'Small' },
  { size: 'default', label: 'Default' },
  { size: 'lg', label: 'Large' },
] as const;

const JOBS = [
  {
    title: 'Frontend Developer',
    company: 'Acme',
    status: 'APPLIED',
    nextStep: 'Follow up, 28 Dec',
  },
  {
    title: 'Backend Engineer',
    company: 'Globex',
    status: 'SAVED',
    nextStep: 'Apply, 30 Dec',
  },
  {
    title: 'Full Stack Developer',
    company: 'Initech',
    status: 'REJECTED',
    nextStep: 'None',
  },
] as const;

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Example({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm text-muted-foreground">{title}</h3>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default function StyleguidePage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Style guide</h1>
        <p className="text-muted-foreground">
          The shared components, in the current theme.
        </p>
      </header>

      <Section id="buttons" title="Buttons">
        <Example title="Variants">
          {VARIANTS.map(({ variant, label }) => (
            <Button key={variant} variant={variant}>
              {label}
            </Button>
          ))}
        </Example>
        <Example title="Sizes">
          {SIZES.map(({ size, label }) => (
            <Button key={size} size={size}>
              {label}
            </Button>
          ))}
        </Example>
        <Example title="Icons and states">
          <Button>
            <PlusIcon data-icon="inline-start" />
            Add job
          </Button>
          <Button variant="outline" size="icon" aria-label="Delete">
            <Trash2Icon />
          </Button>
          <Button disabled>Disabled</Button>
          <Button disabled>
            <Spinner data-icon="inline-start" />
            Saving
          </Button>
        </Example>
      </Section>

      <Section id="inputs" title="Inputs">
        <FieldGroup className="grid md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="sg-title">Job title</FieldLabel>
            <Input id="sg-title" placeholder="Frontend Developer" />
            <FieldDescription>As written in the job post.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="sg-search">Search</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="sg-search"
                type="search"
                placeholder="Search jobs"
              />
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="sg-link">Link (invalid)</FieldLabel>
            <Input
              id="sg-link"
              defaultValue="example.com/job"
              aria-invalid
              aria-describedby="sg-link-error"
            />
            <FieldError id="sg-link-error">
              Start the link with http:// or https://
            </FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="sg-source">Source (disabled)</FieldLabel>
            <Input id="sg-source" defaultValue="LinkedIn" disabled />
          </Field>
          <Field>
            <FieldLabel htmlFor="sg-mode">Work mode</FieldLabel>
            <NativeSelect id="sg-mode" defaultValue="remote">
              <NativeSelectOption value="remote">Remote</NativeSelectOption>
              <NativeSelectOption value="hybrid">Hybrid</NativeSelectOption>
              <NativeSelectOption value="onsite">On-site</NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="sg-notes">Notes</FieldLabel>
            <Textarea id="sg-notes" placeholder="Anything to remember" />
          </Field>
        </FieldGroup>
      </Section>

      <Section id="cards" title="Cards">
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Frontend Developer</CardTitle>
              <CardDescription>Acme, Bengaluru</CardDescription>
              <CardAction>
                <Badge>Applied</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              Builds the customer dashboard with React and TypeScript.
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">View job</Button>
              <Button size="sm" variant="outline">
                Edit
              </Button>
            </CardFooter>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Small card</CardTitle>
              <CardDescription>Tighter spacing, no footer.</CardDescription>
            </CardHeader>
            <CardContent>Useful for lists and phone layouts.</CardContent>
          </Card>
        </div>
      </Section>

      <Section id="badges" title="Badges">
        <Example title="Variants">
          {VARIANTS.map(({ variant, label }) => (
            <Badge key={variant} variant={variant}>
              {label}
            </Badge>
          ))}
        </Example>
        <Example title="Job status">
          {jobStatusSchema.options.map((status) => (
            <JobStatusBadge key={status} status={status} />
          ))}
        </Example>
        <Example title="Job source">
          {jobSourceSchema.options.map((source) => (
            <JobSourceBadge key={source} source={source} />
          ))}
        </Example>
        <Example title="Ways to apply">
          {jobApplyMethodTypeSchema.options.map((type) => (
            <span key={type} className="flex items-center gap-1.5 text-sm">
              <ApplyMethodIcon type={type} />
              {APPLY_METHOD_DISPLAY[type].label}
            </span>
          ))}
        </Example>
      </Section>

      <Section id="table" title="Table">
        <Table>
          <TableCaption>Sample jobs</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Next step</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {JOBS.map((job) => (
              <TableRow key={job.title}>
                <TableCell className="font-medium">{job.title}</TableCell>
                <TableCell>{job.company}</TableCell>
                <TableCell>
                  <JobStatusBadge status={job.status} />
                </TableCell>
                <TableCell>{job.nextStep}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </main>
  );
}
