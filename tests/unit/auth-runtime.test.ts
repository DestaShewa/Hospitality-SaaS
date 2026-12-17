import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { hashPassword } from 'better-auth/crypto';
import { describe, expect, it } from 'vitest';
import { parseAuthEnv } from '@/lib/env-schema';
import { createCoreAuthOptions } from '@/modules/auth/options';

function createEnv(nodeEnv: 'development' | 'production') {
  return parseAuthEnv({
    NODE_ENV: nodeEnv,
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/hospitality_test',
    BETTER_AUTH_SECRET: 'unit-test-secret-key-at-least-32-characters-long',
    BETTER_AUTH_URL:
      nodeEnv === 'production' ? 'https://app.hospitality.et' : 'http://127.0.0.1:3000',
  } as unknown as NodeJS.ProcessEnv);
}

describe('Better Auth security options and runtime lifecycle', () => {
  it('enforces required security, cookie, UUID, sign-up lock, and revocation settings', () => {
    const prodOptions = createCoreAuthOptions(createEnv('production'));

    expect(prodOptions.emailAndPassword.enabled).toBe(true);
    expect(prodOptions.emailAndPassword.disableSignUp).toBe(true);
    expect(prodOptions.session.cookieCache.enabled).toBe(false);
    expect(prodOptions.advanced.database.generateId).toBe('uuid');
    expect(prodOptions.advanced.disableCSRFCheck).toBe(false);
    expect(prodOptions.advanced.disableOriginCheck).toBe(false);
    expect(prodOptions.advanced.useSecureCookies).toBe(true);
    expect(prodOptions.advanced.defaultCookieAttributes).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: true,
    });
    expect(prodOptions.rateLimit.enabled).toBe(true);
    expect(prodOptions.rateLimit.customRules['/sign-in/email']).toEqual({
      window: 60,
      max: 10,
    });
  });

  it('blocks public signup, rejects invalid credentials/untrusted origins, authenticates valid user, and revokes session on sign-out', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const accountId = '22222222-2222-4222-8222-222222222222';
    const passwordHash = await hashPassword('CorrectPass123!');

    const memoryDb = {
      user: [
        {
          id: userId,
          email: 'owner@bistro.et',
          name: 'Selam Owner',
          emailVerified: true,
          image: null,
          isPlatformAdmin: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      session: [] as Record<string, unknown>[],
      account: [
        {
          id: accountId,
          accountId: userId,
          providerId: 'credential',
          userId,
          password: passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      verification: [] as Record<string, unknown>[],
    };

    const env = createEnv('development');
    const auth = betterAuth({
      ...createCoreAuthOptions(env),
      database: memoryAdapter(memoryDb),
      user: {
        additionalFields: {
          isPlatformAdmin: {
            type: 'boolean',
            required: false,
            defaultValue: false,
            input: false,
          },
        },
      },
    });

    // 1. Public registration is disabled
    const signUpResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'attacker@example.com',
          password: 'Password123!',
          name: 'Attacker',
        }),
      })
    );
    expect(signUpResponse.ok).toBe(false);
    expect([400, 403, 404]).toContain(signUpResponse.status);

    // 2. Untrusted Origin rejected (CSRF protection)
    const csrfResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'CorrectPass123!',
        }),
      })
    );
    expect(csrfResponse.status).toBe(403);

    // 3. Wrong password rejected
    const badLoginResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'WrongPassword123!',
        }),
      })
    );
    expect(badLoginResponse.status).toBe(401);

    // 4. Valid login succeeds with HttpOnly + SameSite=Lax + Path=/ cookie and UUID session
    const validLoginResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'CorrectPass123!',
        }),
      })
    );
    expect(validLoginResponse.status).toBe(200);

    const setCookieHeader = validLoginResponse.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('better-auth.session_token=');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Lax');
    expect(setCookieHeader).toContain('Path=/');
    expect(memoryDb.session.length).toBe(1);
    expect(String(memoryDb.session[0]?.id)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );

    const cookiePair = setCookieHeader.split(';')[0] ?? '';

    // 5. Authenticated getSession resolves user without password
    const sessionBeforeLogout = await auth.api.getSession({
      headers: new Headers({ cookie: cookiePair }),
    });
    expect(sessionBeforeLogout?.user.email).toBe('owner@bistro.et');
    expect(sessionBeforeLogout?.user.isPlatformAdmin).toBe(false);

    // 6. Password rotation verifies the current password and revokes other active sessions.
    const secondLoginResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'CorrectPass123!',
        }),
      })
    );
    expect(secondLoginResponse.status).toBe(200);
    expect(memoryDb.session.length).toBe(2);

    const changePasswordResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/change-password', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
          cookie: cookiePair,
        },
        body: JSON.stringify({
          currentPassword: 'CorrectPass123!',
          newPassword: 'NewCorrectPass456!',
          revokeOtherSessions: true,
        }),
      })
    );
    expect(changePasswordResponse.status).toBe(200);
    expect(memoryDb.session.length).toBe(1);
    const rotatedCookiePair =
      changePasswordResponse.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(rotatedCookiePair).toContain('better-auth.session_token=');

    const oldPasswordResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'CorrectPass123!',
        }),
      })
    );
    expect(oldPasswordResponse.status).toBe(401);
    expect(
      await auth.api.getSession({ headers: new Headers({ cookie: cookiePair }) })
    ).toBeNull();
    expect(
      await auth.api.getSession({ headers: new Headers({ cookie: rotatedCookiePair }) })
    ).not.toBeNull();

    // 7. Sign-out deletes the active session and invalidates future checks immediately.
    const signOutResponse = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-out', {
        method: 'POST',
        headers: {
          origin: 'http://127.0.0.1:3000',
          cookie: rotatedCookiePair,
        },
      })
    );
    expect(signOutResponse.status).toBe(200);
    expect(memoryDb.session.length).toBe(0);

    const sessionAfterLogout = await auth.api.getSession({
      headers: new Headers({ cookie: cookiePair }),
    });
    expect(sessionAfterLogout).toBeNull();

    const newPasswordLogin = await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:3000',
        },
        body: JSON.stringify({
          email: 'owner@bistro.et',
          password: 'NewCorrectPass456!',
        }),
      })
    );
    expect(newPasswordLogin.status).toBe(200);
    const newCookiePair = newPasswordLogin.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(newCookiePair).toContain('better-auth.session_token=');
    await auth.handler(
      new Request('http://127.0.0.1:3000/api/auth/sign-out', {
        method: 'POST',
        headers: {
          origin: 'http://127.0.0.1:3000',
          cookie: newCookiePair,
        },
      })
    );
    expect(memoryDb.session.length).toBe(0);
  }, 15000);
});
