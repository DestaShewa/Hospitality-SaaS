import { describe, expect, it } from 'vitest';
import {
  assertSameOriginRequest,
  ForbiddenOriginError,
  isTrustedOrigin,
} from '@/modules/auth/origin';

describe('origin and CSRF validation', () => {
  it('accepts requests whose Origin matches host or allowedOrigins', () => {
    expect(
      isTrustedOrigin({
        origin: 'https://app.hospitality.et',
        referer: null,
        host: 'app.hospitality.et',
        protocol: 'https',
      })
    ).toBe(true);

    expect(
      isTrustedOrigin({
        origin: 'http://127.0.0.1:3000',
        referer: null,
        host: 'localhost:3000',
        protocol: 'http',
        allowedOrigins: ['http://127.0.0.1:3000'],
      })
    ).toBe(true);
  });

  it('accepts Referer fallback when Origin header is omitted', () => {
    expect(
      isTrustedOrigin({
        origin: null,
        referer: 'https://app.hospitality.et/dashboard',
        host: 'app.hospitality.et',
        protocol: 'https',
      })
    ).toBe(true);
  });

  it('rejects missing Origin/Referer and cross-origin requests', () => {
    expect(
      isTrustedOrigin({
        origin: null,
        referer: null,
        host: 'app.hospitality.et',
        protocol: 'https',
      })
    ).toBe(false);

    expect(
      isTrustedOrigin({
        origin: 'https://attacker.example',
        referer: null,
        host: 'app.hospitality.et',
        protocol: 'https',
      })
    ).toBe(false);
  });

  it('throws ForbiddenOriginError on untrusted mutating requests', () => {
    const untrustedRequest = new Request('https://app.hospitality.et/api/custom', {
      method: 'POST',
      headers: {
        host: 'app.hospitality.et',
        origin: 'https://attacker.example',
      },
    });

    expect(() => assertSameOriginRequest(untrustedRequest)).toThrow(ForbiddenOriginError);

    const trustedRequest = new Request('https://app.hospitality.et/api/custom', {
      method: 'POST',
      headers: {
        host: 'app.hospitality.et',
        origin: 'https://app.hospitality.et',
      },
    });

    expect(() => assertSameOriginRequest(trustedRequest)).not.toThrow();
  });
});
