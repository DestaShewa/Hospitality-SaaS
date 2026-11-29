import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';
import { Pool } from 'pg';
import { z } from 'zod';
import { parseServerEnv } from '../src/lib/env-schema';

const seedAdminEnvSchema = z.object({
  SEED_ADMIN_EMAIL: z
    .string({ error: 'SEED_ADMIN_EMAIL is required' })
    .trim()
    .email('SEED_ADMIN_EMAIL must be a valid email address')
    .transform((value) => value.toLowerCase()),
  SEED_ADMIN_PASSWORD: z
    .string({ error: 'SEED_ADMIN_PASSWORD is required' })
    .min(8, 'SEED_ADMIN_PASSWORD must be at least 8 characters')
    .max(128, 'SEED_ADMIN_PASSWORD must be at most 128 characters'),
  SEED_ADMIN_NAME: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .optional()
    .default('Platform Administrator'),
});

async function main(): Promise<void> {
  const serverEnv = parseServerEnv(process.env);
  const adminConfig = seedAdminEnvSchema.parse(process.env);

  const pool = new Pool({
    connectionString: serverEnv.DATABASE_URL,
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  const passwordHash = await hashPassword(adminConfig.SEED_ADMIN_PASSWORD);

  try {
    await prisma.$connect();

    await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email: adminConfig.SEED_ADMIN_EMAIL },
        select: { id: true, email: true, isPlatformAdmin: true },
      });

      if (existingUser) {
        await tx.user.update({
          where: { id: existingUser.id },
          data: {
            isPlatformAdmin: true,
            name: adminConfig.SEED_ADMIN_NAME,
          },
        });

        const existingCredential = await tx.account.findFirst({
          where: {
            userId: existingUser.id,
            providerId: 'credential',
          },
          select: { id: true },
        });

        if (existingCredential) {
          await tx.account.update({
            where: { id: existingCredential.id },
            data: { password: passwordHash },
          });
        } else {
          await tx.account.create({
            data: {
              id: randomUUID(),
              accountId: existingUser.id,
              providerId: 'credential',
              userId: existingUser.id,
              password: passwordHash,
            },
          });
        }

        console.log(`Updated platform administrator account for ${adminConfig.SEED_ADMIN_EMAIL}.`);
        return;
      }

      const newUserId = randomUUID();
      await tx.user.create({
        data: {
          id: newUserId,
          email: adminConfig.SEED_ADMIN_EMAIL,
          name: adminConfig.SEED_ADMIN_NAME,
          emailVerified: true,
          isPlatformAdmin: true,
        },
      });

      await tx.account.create({
        data: {
          id: randomUUID(),
          accountId: newUserId,
          providerId: 'credential',
          userId: newUserId,
          password: passwordHash,
        },
      });

      console.log(`Provisioned platform administrator account for ${adminConfig.SEED_ADMIN_EMAIL}.`);
    });
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unknown error provisioning platform admin';
  console.error(`Platform admin provisioning failed: ${message}`);
  process.exit(1);
});
