import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { parseServerEnv } from '../src/lib/env-schema';

async function main(): Promise<void> {
  const env = parseServerEnv(process.env);
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const testEmail = `db-verify-${suffix}@example.local`;
  const testSlug = `db-verify-${suffix}`;

  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: testEmail,
          passwordHash: 'verification-placeholder-hash',
          name: 'DB Verification User',
          isPlatformAdmin: false,
        },
      });

      const business = await tx.business.create({
        data: {
          slug: testSlug,
          nameEn: 'DB Verification Cafe',
          defaultLocale: 'EN',
          status: 'DRAFT',
        },
      });

      const membership = await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId: user.id,
          role: 'OWNER',
        },
        include: {
          user: true,
          business: true,
        },
      });

      if (membership.user.email !== testEmail || membership.business.slug !== testSlug) {
        throw new Error('Relational verification mismatch');
      }

      // Clean up verification records inside the transaction
      await tx.businessMembership.delete({ where: { id: membership.id } });
      await tx.business.delete({ where: { id: business.id } });
      await tx.user.delete({ where: { id: user.id } });
    });

    console.log('Database connectivity, schema, and relational persistence verified.');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown database verification error';
  console.error(`Database verification failed: ${message}`);
  process.exit(1);
});
