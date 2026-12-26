import { getContactLink } from './contact-link';

describe('getContactLink', () => {
  it.each([
    ['LINK', 'https://acme.test/1', 'https://acme.test/1'],
    ['LINK', 'https://acme.test/senior dev', 'https://acme.test/senior%20dev'],
    ['LINK', 'javascript:alert(1)', undefined],
    ['EMAIL', 'hr+jobs@acme.test', 'mailto:hr%2Bjobs@acme.test'],
    ['EMAIL', 'a?cc=b@acme.test', 'mailto:a%3Fcc%3Db@acme.test'],
    ['DM', 'https://linkedin.com/in/priya', 'https://linkedin.com/in/priya'],
    ['DM', '@priya', undefined],
    ['WHATSAPP', '+44 7700 900123', 'https://wa.me/447700900123'],
    ['WHATSAPP', '98765 43210', 'https://wa.me/919876543210'],
    ['WHATSAPP', '098765-43210', 'https://wa.me/919876543210'],
    ['WHATSAPP', '0044 7700 900123', 'https://wa.me/447700900123'],
    ['WHATSAPP', 'https://wa.me/message/X', 'https://wa.me/message/X'],
    [
      'WHATSAPP',
      'https://wa.me/919876543210?text=Hi there 2',
      'https://wa.me/919876543210?text=Hi%20there%202',
    ],
    ['PHONE', '+91 (987) 654-3210', 'tel:+919876543210'],
    ['OTHER', 'Walk in at 10', undefined],
    ['OTHER', 'https://acme.test or walk in', undefined],
    ['OTHER', 'javascript:alert(1)', undefined],
  ] as const)('%s %s', (type, value, href) => {
    expect(getContactLink(type, value)?.href).toBe(href);
  });
});
