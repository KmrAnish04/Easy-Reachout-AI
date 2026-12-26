import { Badge } from 'easyreachout-ui';

export const Variants = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge>Applied</Badge>
    <Badge variant="secondary">LinkedIn</Badge>
    <Badge variant="outline">Saved</Badge>
    <Badge variant="destructive">Rejected</Badge>
    <Badge variant="ghost">Closed</Badge>
    <Badge variant="link">Referral</Badge>
  </div>
);

export const Skills = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge variant="secondary">React</Badge>
    <Badge variant="secondary">TypeScript</Badge>
    <Badge variant="secondary">Next.js</Badge>
  </div>
);
