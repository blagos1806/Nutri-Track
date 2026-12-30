import { describe, expect, it } from 'vitest';
import { getRequiredJwtSecret } from '../src/config/env';

describe('getRequiredJwtSecret', () => {
  it('rejects a missing secret', () => {
    expect(() =>
      getRequiredJwtSecret({ JWT_SECRET: undefined } as NodeJS.ProcessEnv)
    ).toThrow('JWT_SECRET is required');
  });

  it('rejects an empty secret', () => {
    expect(() =>
      getRequiredJwtSecret({ JWT_SECRET: '   ' } as NodeJS.ProcessEnv)
    ).toThrow('JWT_SECRET is required');
  });

  it('rejects a secret shorter than 32 bytes', () => {
    expect(() =>
      getRequiredJwtSecret({ JWT_SECRET: 'too-short' } as NodeJS.ProcessEnv)
    ).toThrow('JWT_SECRET must contain at least 32 bytes');
  });

  it('returns a trimmed valid secret', () => {
    expect(
      getRequiredJwtSecret({
        JWT_SECRET: '  valid-test-secret-at-least-32bytes  ',
      } as NodeJS.ProcessEnv)
    ).toBe('valid-test-secret-at-least-32bytes');
  });
});
