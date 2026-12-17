import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getAuthEnvMock, getCurrentSessionMock, getAuthMock, authHandlerMock } = vi.hoisted(() => ({
  getAuthEnvMock: vi.fn(),
  getCurrentSessionMock: vi.fn(),
  getAuthMock: vi.fn(),
  authHandlerMock: vi.fn(),
}));

vi.mock('@/lib/env', () => ({ getAuthEnv: getAuthEnvMock }));
vi.mock('@/modules/auth/session', () => ({ getCurrentSession: getCurrentSessionMock }));
vi.mock('@/modules/auth/auth', () => ({ getAuth: getAuthMock }));

import { POST } from '@/app/api/account/password/route';

function makeRequest(
  body: unknown,
  origin = 'https://app.example'
) {
  return new Request(`${origin}/api/account/password`, {
    method: 'POST',
    headers: {
      Origin: origin,
      Host: 'app.example',
      'Content-Type': 'application/json',
      Cookie: 'better-auth.session_token=test-session',
    },
    body: JSON.stringify(body),
  });
}

describe('Account password route', () => {
  beforeEach(() => {
    getAuthEnvMock.mockReset().mockReturnValue({
      authBaseUrl: 'https://app.example',
      trustedOrigins: [],
    });
    getCurrentSessionMock.mockReset().mockResolvedValue({ user: { id: 'user-id' } });
    authHandlerMock
      .mockReset()
      .mockResolvedValue(
        new Response(JSON.stringify({ token: 'private-token' }), {
          status: 200,
          headers: { 'set-cookie': 'better-auth.session_token=rotated; Path=/; HttpOnly' },
        })
      );
    getAuthMock.mockReset().mockReturnValue({ handler: authHandlerMock });
  });

  it('changes the authenticated user password and revokes other sessions', async () => {
    const request = makeRequest({
      currentPassword: 'ExistingPass123!',
      newPassword: 'NewStrongPass456!',
      confirmPassword: 'NewStrongPass456!',
    });
    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { changed: true, otherSessionsRevoked: true },
    });
    expect(response.headers.get('set-cookie')).toContain(
      'better-auth.session_token=rotated'
    );
    expect(getCurrentSessionMock).toHaveBeenCalledWith(request.headers);
    expect(authHandlerMock).toHaveBeenCalledOnce();
    const authRequest = authHandlerMock.mock.calls[0]?.[0] as Request;
    expect(authRequest.url).toBe('https://app.example/api/auth/change-password');
    expect(await authRequest.json()).toEqual({
        currentPassword: 'ExistingPass123!',
        newPassword: 'NewStrongPass456!',
        revokeOtherSessions: true,
    });
  });

  it('requires authentication, same-origin, and valid matching password fields', async () => {
    getCurrentSessionMock.mockResolvedValueOnce(null);
    const unauthenticated = await POST(
      makeRequest({
        currentPassword: 'ExistingPass123!',
        newPassword: 'NewStrongPass456!',
        confirmPassword: 'NewStrongPass456!',
      })
    );
    expect(unauthenticated.status).toBe(401);

    const untrustedOrigin = await POST(
      makeRequest(
        {
          currentPassword: 'ExistingPass123!',
          newPassword: 'NewStrongPass456!',
          confirmPassword: 'NewStrongPass456!',
        },
        'https://attacker.example'
      )
    );
    expect(untrustedOrigin.status).toBe(403);

    const invalid = await POST(
      makeRequest({
        currentPassword: 'ExistingPass123!',
        newPassword: 'NewStrongPass456!',
        confirmPassword: 'WrongStrongPass456!',
      })
    );
    expect(invalid.status).toBe(400);
    expect(authHandlerMock).not.toHaveBeenCalled();
  });
});
