import type { AuthEnv } from '@/lib/env-schema';

export function createCoreAuthOptions(env: AuthEnv) {
  const isProduction = env.NODE_ENV === 'production';

  return {
    appName: 'Hospitality SaaS',
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.authBaseUrl,
    trustedOrigins: env.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },
    rateLimit: {
      enabled: true,
      storage: 'memory' as const,
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': {
          window: 60,
          max: 10,
        },
      },
    },
    advanced: {
      disableCSRFCheck: false,
      disableOriginCheck: false,
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax' as const,
        path: '/',
        ...(isProduction ? { secure: true } : {}),
      },
      database: {
        generateId: 'uuid' as const,
      },
    },
  };
}
