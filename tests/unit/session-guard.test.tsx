import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const redirectMock = vi.fn((target: string): never => {
  throw new Error(`NEXT_REDIRECT:${target}`);
});
const headersMock = vi.fn();
const getSessionMock = vi.fn();
const signOutServerMock = vi.fn();
const deleteManyMock = vi.fn();
const findUserMock = vi.fn();
const pushMock = vi.fn();
const refreshMock = vi.fn();
const signOutClientMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  redirect: (target: string) => redirectMock(target),
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock('next/headers', () => ({
  headers: () => headersMock(),
}));

vi.mock('@/modules/auth/auth', () => ({
  getAuth: () => ({
    api: {
      getSession: (opts: { headers: Headers }) => getSessionMock(opts),
      signOut: (opts: { headers: Headers }) => signOutServerMock(opts),
    },
  }),
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    user: {
      findUnique: (args: unknown) => findUserMock(args),
    },
    session: {
      deleteMany: (args: unknown) => deleteManyMock(args),
    },
  }),
}));

vi.mock('@/modules/auth/client', () => ({
  signOut: () => signOutClientMock(),
}));

import { LogoutButton } from '@/components/auth/logout-button';
import {
  getCurrentSession,
  requireAuthenticatedUser,
  revokeAllUserSessions,
} from '@/modules/auth/session';

describe('Server session guards and logout flow', () => {
  beforeEach(() => {
    redirectMock.mockClear();
    headersMock.mockReset();
    getSessionMock.mockReset();
    signOutServerMock.mockReset();
    deleteManyMock.mockReset();
    findUserMock.mockReset();
    pushMock.mockReset();
    refreshMock.mockReset();
    signOutClientMock.mockReset();
  });

  it('returns null without querying Better Auth when no session cookie is present', async () => {
    const session = await getCurrentSession(new Headers());

    expect(session).toBeNull();
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated requests to /login in requireAuthenticatedUser', async () => {
    await expect(requireAuthenticatedUser(new Headers())).rejects.toThrow('NEXT_REDIRECT:/login');
    expect(redirectMock).toHaveBeenCalledWith('/login');
  });

  it('returns sanitized user and session data when a valid DB session is resolved', async () => {
    getSessionMock.mockResolvedValue({
      session: {
        id: 'session-1',
        userId: 'user-1',
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        token: 'raw-secret-token',
      },
      user: {
        id: 'user-1',
        email: 'manager@cafe.et',
        name: 'Dawit Manager',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
      },
    });
    findUserMock.mockResolvedValue({ disabledAt: null, deletedAt: null });

    const result = await requireAuthenticatedUser(
      new Headers({ cookie: 'better-auth.session_token=signed-cookie-value' })
    );

    expect(result.user.email).toBe('manager@cafe.et');
    expect('token' in result.session).toBe(false);
  });

  it('rejects sessions for globally deactivated accounts', async () => {
    getSessionMock.mockResolvedValue({
      session: {
        id: 'session-disabled',
        userId: 'user-disabled',
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
      },
      user: {
        id: 'user-disabled',
        email: 'disabled@example.com',
        name: 'Disabled User',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
      },
    });
    findUserMock.mockResolvedValue({ disabledAt: new Date() });

    const result = await getCurrentSession(
      new Headers({ cookie: 'better-auth.session_token=signed-cookie-value' })
    );

    expect(result).toBeNull();
  });

  it('revokes all database sessions for a user via Prisma deleteMany', async () => {
    deleteManyMock.mockResolvedValue({ count: 3 });

    const count = await revokeAllUserSessions('user-1');

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(count).toBe(3);
  });

  it('invokes client signOut and navigates back to /login from LogoutButton', async () => {
    const user = userEvent.setup();
    signOutClientMock.mockResolvedValue({ data: { success: true }, error: null });

    render(<LogoutButton />);
    await user.click(screen.getByRole('button', { name: /Sign out/i }));

    await waitFor(() => {
      expect(signOutClientMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/login');
      expect(refreshMock).toHaveBeenCalled();
    });
  });
});
