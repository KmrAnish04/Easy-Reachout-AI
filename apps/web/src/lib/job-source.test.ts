import { detectJobSource } from './job-source';

describe('detectJobSource', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/123', 'LINKEDIN'],
    ['https://lnkd.in/abc', 'LINKEDIN'],
    ['https://www.naukri.com/job-listings-1', 'NAUKRI'],
    ['https://in.indeed.com/viewjob?jk=1', 'INDEED'],
    ['https://www.indeed.co.uk/viewjob', 'INDEED'],
    ['https://www.glassdoor.co.in/job', 'GLASSDOOR'],
    ['https://wellfound.com/jobs/1', 'WELLFOUND'],
    ['https://www.instahyre.com/job-1', 'INSTAHYRE'],
    ['https://chat.whatsapp.com/abc', 'WHATSAPP'],
    [' https://t.me/jobs/5 ', 'TELEGRAM'],
  ])('%s is %s', (link, source) => {
    expect(detectJobSource(link)).toBe(source);
  });

  it.each([
    '',
    'linkedin',
    'https://careers.acme.com/1',
    'https://notlinkedin.com/jobs',
    'https://linkedin.com.evil.test/jobs',
    'https://acme.com/?from=linkedin.com',
  ])('knows no source for "%s"', (link) => {
    expect(detectJobSource(link)).toBeNull();
  });
});
