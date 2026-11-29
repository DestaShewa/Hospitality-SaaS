import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string({
      error: 'Email is required',
    })
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .transform((value) => value.toLowerCase()),
  password: z
    .string({
      error: 'Password is required',
    })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string | null;
  isPlatformAdmin: boolean;
}

export interface AuthenticatedSession {
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
  user: AuthenticatedUser;
}

export interface RawAuthSessionResult {
  session: {
    id: string;
    userId: string;
    expiresAt: Date | string;
    token?: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  };
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    image?: string | null;
    isPlatformAdmin?: boolean;
    passwordHash?: string | null;
  };
}

export function safeRedirectPath(candidate: string | null | undefined, fallback = '/dashboard'): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  return trimmed;
}

export function hasSessionCookieHeader(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) {
    return false;
  }

  return /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/.test(cookieHeader);
}

export function toSafeAuthenticatedSession(
  raw: RawAuthSessionResult | null | undefined
): AuthenticatedSession | null {
  if (!raw || !raw.session || !raw.user) {
    return null;
  }

  const expiresAt =
    raw.session.expiresAt instanceof Date
      ? raw.session.expiresAt
      : new Date(raw.session.expiresAt);

  if (Number.isNaN(expiresAt.getTime())) {
    return null;
  }

  return {
    session: {
      id: raw.session.id,
      userId: raw.session.userId,
      expiresAt,
    },
    user: {
      id: raw.user.id,
      email: raw.user.email,
      name: raw.user.name,
      emailVerified: Boolean(raw.user.emailVerified),
      image: raw.user.image ?? null,
      isPlatformAdmin: Boolean(raw.user.isPlatformAdmin),
    },
  };
}
