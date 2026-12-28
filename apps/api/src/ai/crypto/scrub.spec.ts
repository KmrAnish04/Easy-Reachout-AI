import { scrub } from './scrub';

// Built at runtime so secret scanners don't flag the file.
const body = 'Ab1_cD2-'.repeat(5);
const KEYS = {
  'OpenAI legacy': `sk-${'aB3'.repeat(16)}`,
  'OpenAI project': `sk-proj-${body}`,
  'OpenAI service account': `sk-svcacct-${body}`,
  'OpenAI partly masked': `sk-proj-${'*'.repeat(20)}wxyz`,
  Anthropic: `sk-ant-api03-${body}`,
  Google: `AIza${body.slice(0, 35)}`,
  'Google auth': `AQ.${body}`,
};

describe('scrub', () => {
  it.each(Object.entries(KEYS))('masks a %s key', (_name, key) => {
    expect(scrub(`Incorrect API key: ${key}.`)).toBe(
      'Incorrect API key: [REDACTED].',
    );
  });

  it('masks keys in URLs and objects', () => {
    expect(scrub(`https://example.com/v1?key=${KEYS.Google}&a=1`)).toBe(
      'https://example.com/v1?key=[REDACTED]&a=1',
    );
    expect(scrub({ apiKey: KEYS.Anthropic })).toBe('{"apiKey":"[REDACTED]"}');
    expect(scrub({ body: `line\n${KEYS['OpenAI project']}` })).not.toContain(
      body,
    );
  });

  it('masks keys in an error, its stack and its cause', () => {
    const cause = new Error(`rejected ${KEYS.Anthropic}`);
    const error = new Error(`failed with ${KEYS.Google}`, { cause });

    const result = scrub(error);

    expect(result).toContain('failed with [REDACTED]');
    expect(result).toContain('Caused by: Error: rejected [REDACTED]');
    expect(result).not.toContain(body.slice(0, 20));
  });

  it('masks bearer tokens and known secrets of any format', () => {
    expect(scrub('Authorization: Bearer abc123def456')).toBe(
      'Authorization: Bearer [REDACTED]',
    );
    expect(scrub('bad key my-custom-key', ['my-custom-key'])).toBe(
      'bad key [REDACTED]',
    );
  });

  it('leaves ordinary text alone', () => {
    const text = 'task-scheduler-worker-timeout for model gpt-x (status 429)';

    expect(scrub(text, [''])).toBe(text);
  });
});
