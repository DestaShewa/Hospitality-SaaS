import { describe, expect, it } from 'vitest';
import { parseAuthEnv, parseServerEnv } from '@/lib/env-schema';

function asProcessEnv(input: Record<string, string | undefined>): NodeJS.ProcessEnv {
  return input as unknown as NodeJS.ProcessEnv;
}

const VALID_TEST_SECRET = 'test-only-signing-key-value-at-least-32-chars-long';

describe('parseServerEnv', () => {
  it('accepts a valid postgres:// URL and applies default NODE_ENV', () => {
    const result = parseServerEnv(
      asProcessEnv({
        DATABASE_URL: 'postgres://user:pass@localhost:5432/hospitality_dev',
      })
    );

    expect(result).toEqual({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgres://user:pass@localhost:5432/hospitality_dev',
      APP_URL: undefined,
      GEMINI_API_KEY: undefined,
      BETTER_AUTH_SECRET: undefined,
      BETTER_AUTH_URL: undefined,
    });
  });

  it('accepts a valid postgresql:// URL and explicit NODE_ENV', () => {
    const result = parseServerEnv(
      asProcessEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_test',
      })
    );

    expect(result.NODE_ENV).toBe('test');
    expect(result.DATABASE_URL).toBe('postgresql://user:pass@localhost:5432/hospitality_test');
  });

  it('treats empty optional APP_URL, GEMINI_API_KEY, and Better Auth strings as undefined', () => {
    const result = parseServerEnv(
      asProcessEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_prod',
        APP_URL: '',
        GEMINI_API_KEY: '',
        BETTER_AUTH_SECRET: '',
        BETTER_AUTH_URL: '',
      })
    );

    expect(result.APP_URL).toBeUndefined();
    expect(result.GEMINI_API_KEY).toBeUndefined();
    expect(result.BETTER_AUTH_SECRET).toBeUndefined();
    expect(result.BETTER_AUTH_URL).toBeUndefined();
  });

  it('preserves valid optional APP_URL, GEMINI_API_KEY, and Better Auth values', () => {
    const result = parseServerEnv(
      asProcessEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
        APP_URL: 'http://localhost:3000',
        GEMINI_API_KEY: 'test-placeholder-value',
        BETTER_AUTH_SECRET: VALID_TEST_SECRET,
        BETTER_AUTH_URL: 'http://127.0.0.1:3000',
      })
    );

    expect(result.APP_URL).toBe('http://localhost:3000');
    expect(result.GEMINI_API_KEY).toBe('test-placeholder-value');
    expect(result.BETTER_AUTH_SECRET).toBe(VALID_TEST_SECRET);
    expect(result.BETTER_AUTH_URL).toBe('http://127.0.0.1:3000');
  });

  it('rejects a missing or whitespace-only DATABASE_URL', () => {
    expect(() => parseServerEnv(asProcessEnv({}))).toThrow(/DATABASE_URL/i);
    expect(() => parseServerEnv(asProcessEnv({ DATABASE_URL: '   ' }))).toThrow(/DATABASE_URL/i);
  });

  it('rejects a non-PostgreSQL DATABASE_URL scheme', () => {
    expect(() =>
      parseServerEnv(
        asProcessEnv({
          DATABASE_URL: 'mysql://user:pass@localhost:3306/hospitality',
        })
      )
    ).toThrow(/PostgreSQL/i);
  });

  it('rejects an invalid APP_URL or BETTER_AUTH_URL', () => {
    expect(() =>
      parseServerEnv(
        asProcessEnv({
          DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
          APP_URL: 'not-a-valid-url',
        })
      )
    ).toThrow(/APP_URL/i);

    expect(() =>
      parseServerEnv(
        asProcessEnv({
          DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
          BETTER_AUTH_URL: 'not-a-valid-url',
        })
      )
    ).toThrow(/BETTER_AUTH_URL/i);
  });

  it('rejects a BETTER_AUTH_SECRET shorter than 32 characters', () => {
    expect(() =>
      parseServerEnv(
        asProcessEnv({
          DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
          BETTER_AUTH_SECRET: 'too-short-secret',
        })
      )
    ).toThrow(/BETTER_AUTH_SECRET/i);
  });
});

describe('parseAuthEnv', () => {
  it('requires BETTER_AUTH_SECRET', () => {
    expect(() =>
      parseAuthEnv(
        asProcessEnv({
          DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
        })
      )
    ).toThrow(/BETTER_AUTH_SECRET/i);
  });

  it('resolves authBaseUrl from APP_URL when BETTER_AUTH_URL is omitted', () => {
    const result = parseAuthEnv(
      asProcessEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_prod',
        APP_URL: 'https://menu.example.com/some-path',
        BETTER_AUTH_SECRET: VALID_TEST_SECRET,
      })
    );

    expect(result.authBaseUrl).toBe('https://menu.example.com');
    expect(result.trustedOrigins).toEqual(['https://menu.example.com']);
  });

  it('requires BETTER_AUTH_URL or APP_URL in production', () => {
    expect(() =>
      parseAuthEnv(
        asProcessEnv({
          NODE_ENV: 'production',
          DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_prod',
          BETTER_AUTH_SECRET: VALID_TEST_SECRET,
        })
      )
    ).toThrow(/BETTER_AUTH_URL or APP_URL/i);
  });

  it('defaults to 127.0.0.1:3000 and includes localhost in non-production', () => {
    const result = parseAuthEnv(
      asProcessEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_dev',
        BETTER_AUTH_SECRET: VALID_TEST_SECRET,
      })
    );

    expect(result.authBaseUrl).toBe('http://127.0.0.1:3000');
    expect(result.trustedOrigins).toContain('http://127.0.0.1:3000');
    expect(result.trustedOrigins).toContain('http://localhost:3000');
  });
});
