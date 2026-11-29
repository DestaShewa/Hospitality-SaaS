import { describe, expect, it } from 'vitest';
import {
  hasSessionCookieHeader,
  loginSchema,
  safeRedirectPath,
  toSafeAuthenticatedSession,
} from '@/modules/auth/schemas';

describe('loginSchema', () => {
  it('normalizes valid email to lowercase and accepts valid password', () => {
    const parsed = loginSchema.parse({
      email: '  Owner@Bistro.ET  ',
      password: 'ValidPassword123!',
    });

    expect(parsed).toEqual({
      email: 'owner@bistro.et',
      password: 'ValidPassword123!',
    });
  });

  it('rejects malformed emails and out-of-bounds passwords', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'ValidPassword123!' }).success).toBe(
      false
    );
    expect(loginSchema.safeParse({ email: 'owner@bistro.et', password: 'short' }).success).toBe(
      false
    );
    expect(
      loginSchema.safeParse({ email: 'owner@bistro.et', password: 'a'.repeat(129) }).success
    ).toBe(false);
  });
});

describe('safeRedirectPath', () => {
  it('allows relative internal paths and blocks protocol/open-redirect payloads', () => {
    expect(safeRedirectPath('/dashboard')).toBe('/dashboard');
    expect(safeRedirectPath('/dashboard?tab=overview')).toBe('/dashboard?tab=overview');
    expect(safeRedirectPath(undefined)).toBe('/dashboard');
    expect(safeRedirectPath('//evil.example/steal')).toBe('/dashboard');
    expect(safeRedirectPath('https://evil.example/steal')).toBe('/dashboard');
    expect(safeRedirectPath('/\\evil.example')).toBe('/dashboard');
  });
});

describe('hasSessionCookieHeader', () => {
  it('detects standard and __Secure Better Auth session cookies', () => {
    expect(hasSessionCookieHeader(null)).toBe(false);
    expect(hasSessionCookieHeader('locale=en; theme=light')).toBe(false);
    expect(hasSessionCookieHeader('better-auth.session_token=abc.123')).toBe(true);
    expect(hasSessionCookieHeader('locale=en; __Secure-better-auth.session_token=abc.123')).toBe(
      true
    );
  });
});

describe('toSafeAuthenticatedSession', () => {
  it('projects only non-sensitive session and user attributes', () => {
    const safeSession = toSafeAuthenticatedSession({
      session: {
        id: 'session-uuid',
        userId: 'user-uuid',
        expiresAt: '2026-12-01T00:00:00.000Z',
        token: 'secret-session-token-never-expose',
        ipAddress: '127.0.0.1',
        userAgent: 'TestBrowser',
      },
      user: {
        id: 'user-uuid',
        email: 'owner@bistro.et',
        name: 'Owner User',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
        passwordHash: 'secret-hash-never-expose',
      },
    });

    expect(safeSession).not.toBeNull();
    expect(safeSession?.user).toEqual({
      id: 'user-uuid',
      email: 'owner@bistro.et',
      name: 'Owner User',
      emailVerified: true,
      image: null,
      isPlatformAdmin: false,
    });
    expect('token' in (safeSession?.session ?? {})).toBe(false);
    expect('passwordHash' in (safeSession?.user ?? {})).toBe(false);
  });
});
