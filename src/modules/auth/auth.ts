import 'server-only';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { getPrismaClient } from '@/lib/db/prisma';
import { getAuthEnv } from '@/lib/env';
import { createCoreAuthOptions } from './options';

function createBetterAuth() {
  const env = getAuthEnv();
  const prisma = getPrismaClient();
  const coreOptions = createCoreAuthOptions(env);

  return betterAuth({
    ...coreOptions,
    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),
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
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await prisma.user.findUnique({
              where: { id: session.userId },
              select: { disabledAt: true, deletedAt: true },
            });
            if (user?.disabledAt || user?.deletedAt) {
              throw new APIError('UNAUTHORIZED', {
                message: 'Invalid email or password.',
              });
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export type AuthInstance = ReturnType<typeof createBetterAuth>;

declare global {
  var __hospitalityBetterAuth: AuthInstance | undefined;
}

export function getAuth(): AuthInstance {
  if (globalThis.__hospitalityBetterAuth) {
    return globalThis.__hospitalityBetterAuth;
  }

  const instance = createBetterAuth();
  if (process.env.NODE_ENV !== 'production') {
    globalThis.__hospitalityBetterAuth = instance;
  }

  return instance;
}
