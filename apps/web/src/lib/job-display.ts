import {
  ArchiveIcon,
  AtSignIcon,
  BookmarkIcon,
  BriefcaseIcon,
  Building2Icon,
  CircleEllipsisIcon,
  CircleXIcon,
  ClipboardCheckIcon,
  HandshakeIcon,
  LinkIcon,
  MailIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  NetworkIcon,
  PhoneIcon,
  RocketIcon,
  SearchIcon,
  SendIcon,
  StarIcon,
  TrophyIcon,
  ZapIcon,
  type LucideIcon,
} from 'lucide-react';
import type {
  JobAddedBy,
  JobApplyMethodType,
  JobPersonRole,
  JobSource,
  JobStatus,
  JobType,
  JobWorkMode,
} from '@easy-reachout-ai/shared';

/**
 * How statuses, sources and ways to apply look on every page. Lucide has no
 * brand logos, so sources use ordinary icons.
 */

interface Display {
  label: string;
  icon: LucideIcon;
}

export const JOB_STATUS_DISPLAY: Record<
  JobStatus,
  Display & {
    /** A `Badge` variant. */
    variant:
      'secondary' | 'info' | 'warning' | 'success' | 'destructive' | 'outline';
  }
> = {
  SAVED: { label: 'Saved', icon: BookmarkIcon, variant: 'secondary' },
  APPLIED: { label: 'Applied', icon: ClipboardCheckIcon, variant: 'info' },
  INTERVIEWING: {
    label: 'Interviewing',
    icon: MessagesSquareIcon,
    variant: 'warning',
  },
  OFFER: { label: 'Offer', icon: TrophyIcon, variant: 'success' },
  REJECTED: { label: 'Rejected', icon: CircleXIcon, variant: 'destructive' },
  CLOSED: { label: 'Closed', icon: ArchiveIcon, variant: 'outline' },
};

// Only the icon is coloured, so a source or way to apply doesn't look like a
// status. The colour shows the kind: job board, chat app or person.
const BOARD = 'text-info-foreground';
const CHAT = 'text-success-foreground';
const PERSON = 'text-warning-foreground';
const NEUTRAL = 'text-muted-foreground';

type IconDisplay = Display & { iconClassName: string };

export const JOB_SOURCE_DISPLAY: Record<JobSource, IconDisplay> = {
  LINKEDIN: { label: 'LinkedIn', icon: NetworkIcon, iconClassName: BOARD },
  NAUKRI: { label: 'Naukri', icon: BriefcaseIcon, iconClassName: BOARD },
  INDEED: { label: 'Indeed', icon: SearchIcon, iconClassName: BOARD },
  GLASSDOOR: { label: 'Glassdoor', icon: StarIcon, iconClassName: BOARD },
  WELLFOUND: { label: 'Wellfound', icon: RocketIcon, iconClassName: BOARD },
  INSTAHYRE: { label: 'Instahyre', icon: ZapIcon, iconClassName: BOARD },
  COMPANY_SITE: {
    label: 'Company site',
    icon: Building2Icon,
    iconClassName: NEUTRAL,
  },
  WHATSAPP: { label: 'WhatsApp', icon: MessageCircleIcon, iconClassName: CHAT },
  TELEGRAM: { label: 'Telegram', icon: SendIcon, iconClassName: CHAT },
  REFERRAL: { label: 'Referral', icon: HandshakeIcon, iconClassName: PERSON },
  OTHER: { label: 'Other', icon: CircleEllipsisIcon, iconClassName: NEUTRAL },
};

export const APPLY_METHOD_DISPLAY: Record<JobApplyMethodType, IconDisplay> = {
  LINK: { label: 'Apply link', icon: LinkIcon, iconClassName: BOARD },
  EMAIL: { label: 'Email', icon: MailIcon, iconClassName: PERSON },
  DM: { label: 'DM', icon: AtSignIcon, iconClassName: PERSON },
  WHATSAPP: { label: 'WhatsApp', icon: MessageCircleIcon, iconClassName: CHAT },
  PHONE: { label: 'Phone', icon: PhoneIcon, iconClassName: CHAT },
  OTHER: { label: 'Other', icon: CircleEllipsisIcon, iconClassName: NEUTRAL },
};

/** Only the labels, for a list of choices. */
export const labelsOf = <T extends string>(
  display: Record<T, { label: string }>,
) =>
  Object.fromEntries(
    Object.entries<{ label: string }>(display).map(([key, { label }]) => [
      key,
      label,
    ]),
  ) as Record<T, string>;

export const WORK_MODE_LABELS: Record<JobWorkMode, string> = {
  ONSITE: 'On-site',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  FREELANCE: 'Freelance',
};

export const ADDED_BY_LABELS: Record<JobAddedBy, string> = {
  USER: 'You',
  AGENT: 'Agent',
};

export const PERSON_ROLE_LABELS: Record<JobPersonRole, string> = {
  RECRUITER: 'Recruiter',
  HIRING_MANAGER: 'Hiring manager',
  REFERRAL: 'Referral',
  OTHER: 'Other',
};
