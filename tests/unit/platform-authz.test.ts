import { beforeEach, describe, expect, it, vi } from 'vitest';

const redirectMock = vi.fn((target: string): never => {
  throw new Error(`NEXT_REDIRECT:${target}`);
});
const getCurrentSessionMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  redirect: (target: string) => redirectMock(target),
}));

vi.mock('@/modules/auth/session', () => ({
  getCurrentSession: (headers?: Headers) => getCurrentSessionMock(headers),
}));

import {
  getPlatformAdminContext,
  PlatformAdminForbiddenError,
  requirePlatformAdmin,
  requirePlatformAdminApi,
} from '@/modules/admin/authz';

describe('Platform admin authorization guards', () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getCurrentSessionMock.mockReset();
  });

  it('redirects unauthenticated requests to /login with safe next target', async () => {
    getCurrentSessionMock.mockResolvedValue(null);

    await expect(
      getPlatformAdminContext({ nextPath: '/platform/businesses/new', headers: new Headers() })
    ).rejects.toThrow('NEXT_REDIRECT:/login?next=%2Fplatform%2Fbusinesses%2Fnew');
  });

  it('returns authorized: false for authenticated non-admin users', async () => {
    getCurrentSessionMock.mockResolvedValue({
      session: { id: 'sess-1', userId: 'user-1', expiresAt: new Date() },
      user: {
        id: 'user-1',
        email: 'owner@cafe.et',
        name: 'Business Owner',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
      },
    });

    const context = await getPlatformAdminContext({ headers: new Headers() });
    expect(context.authorized).toBe(false);

    await expect(requirePlatformAdmin({ headers: new Headers() })).rejects.toBeInstanceOf(
      PlatformAdminForbiddenError
    );
  });

  it('returns authorized: true for verified platform administrators', async () => {
    getCurrentSessionMock.mockResolvedValue({
      session: { id: 'sess-2', userId: 'admin-1', expiresAt: new Date() },
      user: {
        id: 'admin-1',
        email: 'admin@hospitality.et',
        name: 'Platform Admin',
        emailVerified: true,
        image: null,
        isPlatformAdmin: true,
      },
    });

    const context = await getPlatformAdminContext({ headers: new Headers() });
    expect(context.authorized).toBe(true);
    expect(context.session.user.isPlatformAdmin).toBe(true);
  });

  it('returns HTTP 401 and 403 outcomes cleanly from requirePlatformAdminApi', async () => {
    getCurrentSessionMock.mockResolvedValueOnce(null);
    const unauthenticated = await requirePlatformAdminApi(new Headers());
    expect(unauthenticated).toEqual({
      ok: false,
      status: 401,
      error: 'Authentication required.',
    });

    getCurrentSessionMock.mockResolvedValueOnce({
      session: { id: 'sess-1', userId: 'user-1', expiresAt: new Date() },
      user: {
        id: 'user-1',
        email: 'staff@cafe.et',
        name: 'Staff User',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
      },
    });
    const forbidden = await requirePlatformAdminApi(new Headers());
    expect(forbidden).toEqual({
      ok: false,
      status: 403,
      error: 'Platform administrator access is required.',
    });
  });
});
