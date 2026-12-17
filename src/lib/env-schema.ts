import { z } from 'zod';

const betterAuthSecretSchema = z
  .string()
  .trim()
  .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters');

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string({
      error: 'DATABASE_URL is required',
    })
    .trim()
    .min(1, 'DATABASE_URL cannot be empty')
    .refine(
      (value) => /^postgres(ql)?:\/\//i.test(value),
      'DATABASE_URL must be a valid PostgreSQL connection URL'
    ),
  APP_URL: z.string().trim().url('APP_URL must be a valid URL').optional(),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  BETTER_AUTH_SECRET: betterAuthSecretSchema.optional(),
  BETTER_AUTH_URL: z.string().trim().url('BETTER_AUTH_URL must be a valid URL').optional(),
  MENU_IMAGE_S3_BUCKET: z.string().trim().min(1).optional(),
  MENU_IMAGE_S3_REGION: z.string().trim().min(1).optional(),
  MENU_IMAGE_S3_ENDPOINT: z.string().trim().url().optional(),
  MENU_IMAGE_S3_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
  MENU_IMAGE_S3_SECRET_ACCESS_KEY: z.string().trim().min(1).optional(),
  MENU_IMAGE_S3_PUBLIC_BASE_URL: z.string().trim().url().optional(),
}).superRefine((env, context) => {
  const storageValues = [
    env.MENU_IMAGE_S3_BUCKET,
    env.MENU_IMAGE_S3_REGION,
    env.MENU_IMAGE_S3_ACCESS_KEY_ID,
    env.MENU_IMAGE_S3_SECRET_ACCESS_KEY,
    env.MENU_IMAGE_S3_PUBLIC_BASE_URL,
  ];
  const configured = storageValues.some(Boolean) || Boolean(env.MENU_IMAGE_S3_ENDPOINT);
  if (configured && storageValues.some((value) => !value)) {
    context.addIssue({
      code: 'custom',
      path: ['MENU_IMAGE_S3_BUCKET'],
      message: 'Configure the complete menu image storage settings or leave them all unset.',
    });
  }
  if (
    env.MENU_IMAGE_S3_PUBLIC_BASE_URL &&
    !/^https:\/\//i.test(env.MENU_IMAGE_S3_PUBLIC_BASE_URL) &&
    env.NODE_ENV === 'production'
  ) {
    context.addIssue({
      code: 'custom',
      path: ['MENU_IMAGE_S3_PUBLIC_BASE_URL'],
      message: 'Public menu image URLs must use HTTPS in production.',
    });
  }
  if (env.MENU_IMAGE_S3_PUBLIC_BASE_URL) {
    const publicBase = new URL(env.MENU_IMAGE_S3_PUBLIC_BASE_URL);
    if (publicBase.search || publicBase.hash) {
      context.addIssue({
        code: 'custom',
        path: ['MENU_IMAGE_S3_PUBLIC_BASE_URL'],
        message: 'Public image base URLs cannot include a query string or fragment.',
      });
    }
  }
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export interface AuthEnv extends ServerEnv {
  BETTER_AUTH_SECRET: string;
  authBaseUrl: string;
  trustedOrigins: string[];
}

export function parseServerEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: rawEnv.NODE_ENV,
    DATABASE_URL: rawEnv.DATABASE_URL,
    APP_URL: rawEnv.APP_URL || undefined,
    GEMINI_API_KEY: rawEnv.GEMINI_API_KEY || undefined,
    BETTER_AUTH_SECRET: rawEnv.BETTER_AUTH_SECRET || undefined,
    BETTER_AUTH_URL: rawEnv.BETTER_AUTH_URL || undefined,
    MENU_IMAGE_S3_BUCKET: rawEnv.MENU_IMAGE_S3_BUCKET || undefined,
    MENU_IMAGE_S3_REGION: rawEnv.MENU_IMAGE_S3_REGION || undefined,
    MENU_IMAGE_S3_ENDPOINT: rawEnv.MENU_IMAGE_S3_ENDPOINT || undefined,
    MENU_IMAGE_S3_ACCESS_KEY_ID: rawEnv.MENU_IMAGE_S3_ACCESS_KEY_ID || undefined,
    MENU_IMAGE_S3_SECRET_ACCESS_KEY: rawEnv.MENU_IMAGE_S3_SECRET_ACCESS_KEY || undefined,
    MENU_IMAGE_S3_PUBLIC_BASE_URL: rawEnv.MENU_IMAGE_S3_PUBLIC_BASE_URL || undefined,
  });

  if (!parsed.success) {
    const formattedErrors = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment configuration: ${formattedErrors}`);
  }

  return parsed.data;
}

export function parseAuthEnv(rawEnv: NodeJS.ProcessEnv = process.env): AuthEnv {
  const baseEnv = parseServerEnv(rawEnv);
  const secretResult = betterAuthSecretSchema.safeParse(baseEnv.BETTER_AUTH_SECRET);

  if (!secretResult.success) {
    const issueMessage =
      secretResult.error.issues[0]?.message ?? 'BETTER_AUTH_SECRET is required';
    throw new Error(`Invalid auth environment configuration: BETTER_AUTH_SECRET: ${issueMessage}`);
  }

  const resolvedBaseUrl =
    baseEnv.BETTER_AUTH_URL ??
    baseEnv.APP_URL ??
    (baseEnv.NODE_ENV !== 'production' ? 'http://127.0.0.1:3000' : undefined);

  if (!resolvedBaseUrl) {
    throw new Error(
      'Invalid auth environment configuration: BETTER_AUTH_URL or APP_URL is required in production'
    );
  }

  const normalizedBaseUrl = new URL(resolvedBaseUrl).origin;
  const originSet = new Set<string>([normalizedBaseUrl]);

  if (baseEnv.APP_URL) {
    originSet.add(new URL(baseEnv.APP_URL).origin);
  }
  if (baseEnv.BETTER_AUTH_URL) {
    originSet.add(new URL(baseEnv.BETTER_AUTH_URL).origin);
  }
  if (baseEnv.NODE_ENV !== 'production') {
    originSet.add('http://127.0.0.1:3000');
    originSet.add('http://localhost:3000');
  }

  return {
    ...baseEnv,
    BETTER_AUTH_SECRET: secretResult.data,
    authBaseUrl: normalizedBaseUrl,
    trustedOrigins: Array.from(originSet),
  };
}
