import { toLoggableInput, toLoggableText } from './to-loggable';

describe('toLoggableInput', () => {
  it('keeps what identifies the job and leaves out private text', () => {
    const saved = toLoggableInput({
      title: 'Backend Engineer',
      skills: ['Node.js'],
      confirmedDifferentJob: false,
      notes: 'SECRET',
      description: 'SECRET',
      nextStep: 'Call SECRET',
      people: [{ name: 'SECRET', phone: 'SECRET' }],
      applyMethods: [{ type: 'EMAIL', value: 'SECRET' }],
      madeUp: 'SECRET',
    });

    expect(saved).toEqual({
      title: 'Backend Engineer',
      skills: ['Node.js'],
      confirmedDifferentJob: false,
    });
  });

  it('copes with input of the wrong type', () => {
    expect(
      toLoggableInput({
        title: { nested: 'SECRET' },
        status: ['SAVED', { nested: 'SECRET' }],
        page: 2,
        company: null,
      }),
    ).toEqual({ status: ['SAVED'], page: 2, company: null });
  });

  it('shortens long text and long lists', () => {
    const { title, skills } = toLoggableInput({
      title: 'x'.repeat(500),
      skills: Array(100).fill('a'),
    });

    expect(title).toBe(`${'x'.repeat(199)}…`);
    expect(skills).toHaveLength(20);
  });
});

describe('toLoggableText', () => {
  it('removes access tokens', () => {
    expect(toLoggableText(`use ero_${'aB3_-'.repeat(8)}xyz now`)).toBe(
      'use [token] now',
    );
  });

  it('never leaves text that Postgres refuses', () => {
    expect(toLoggableText('a\0b\ud83dc')).toBe('abc');
    expect(toLoggableText('😀😀😀', 2)).toBe('😀…');
  });
});
