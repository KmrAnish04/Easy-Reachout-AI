import { BadRequestException } from '@nestjs/common';
import { loginSchema, registerSchema } from '@easy-reachout-ai/shared';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const register = new ZodValidationPipe(registerSchema);
  const login = new ZodValidationPipe(loginSchema);
  const valid = { email: 'User@Example.com', password: 'password123' };

  const messages = (run: () => unknown): unknown => {
    try {
      run();
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse();
      return (response as { message: string[] }).message;
    }
    throw new Error('Expected the body to be rejected');
  };

  it('returns a valid body unchanged', () => {
    expect(register.transform(valid)).toEqual(valid);
  });

  it.each(['notanemail', '@nodomain.com', 'user@', 'user name@domain.com', ''])(
    'rejects %j as an email',
    (email) => {
      const expected = ['email: Invalid email format'];
      expect(messages(() => register.transform({ ...valid, email }))).toEqual(
        expected,
      );
      expect(messages(() => login.transform({ ...valid, email }))).toEqual(
        expected,
      );
    },
  );

  it('needs 8 characters in a new password, but not to log in', () => {
    const short = { ...valid, password: '1234567' };

    expect(messages(() => register.transform(short))).toEqual([
      'password: Password must be at least 8 characters',
    ]);
    expect(login.transform(short)).toEqual(short);
  });

  it('reports every missing field', () => {
    expect(messages(() => register.transform({}))).toEqual([
      'email: Required',
      'password: Required',
    ]);
    expect(messages(() => register.transform(undefined))).toEqual([
      'body: Required',
    ]);
  });

  it('rejects unknown fields without repeating their values', () => {
    expect(
      messages(() => register.transform({ ...valid, role: 'admin' })),
    ).toEqual(["body: Unrecognized key(s) in object: 'role'"]);
  });
});
