import type { JobApplyMethodType } from '@easy-reachout-ai/shared';

export interface ContactLink {
  href: string;
  /** What the button does. */
  label: string;
  /** Whether it's a website, which opens in a new tab. */
  isWebsite: boolean;
}

/** The value comes from the user, so nothing but these ever becomes a link. */
const isWebLink = (value: string) => /^https?:\/\//i.test(value);

const website = (href: string, label: string): ContactLink => ({
  // The form accepts a link with a space in it, as browsers do.
  href: href.replace(/\s/g, '%20'),
  label,
  isWebsite: true,
});

/**
 * WhatsApp needs the country code. A number without one is taken as Indian if
 * it looks like an Indian mobile: ten digits from 6 to 9, or with a 0 in front.
 */
function toWhatsAppNumber(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (value.trim().startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  const mobile = /^0?([6-9]\d{9})$/.exec(digits)?.[1];
  return mobile ? `91${mobile}` : digits;
}

/** Where a way to apply leads, or null if it's only text, such as "@priya". */
export function getContactLink(
  type: JobApplyMethodType,
  value: string,
): ContactLink | null {
  switch (type) {
    case 'LINK':
      return isWebLink(value) ? website(value, 'Open link') : null;
    case 'DM':
      return isWebLink(value) ? website(value, 'Open profile') : null;
    case 'WHATSAPP':
      return website(
        isWebLink(value) ? value : `https://wa.me/${toWhatsAppNumber(value)}`,
        'Open WhatsApp',
      );
    case 'EMAIL':
      return {
        // Encoded, so an address can't add a subject or other people.
        href: `mailto:${encodeURIComponent(value).replace('%40', '@')}`,
        label: 'Write email',
        isWebsite: false,
      };
    case 'PHONE':
      return {
        href: `tel:${value.replace(/[^\d+]/g, '')}`,
        label: 'Call',
        isWebsite: false,
      };
    case 'OTHER':
      // With a space, it's more likely a sentence that starts with a link.
      return isWebLink(value) && !/\s/.test(value)
        ? website(value, 'Open link')
        : null;
  }
}
