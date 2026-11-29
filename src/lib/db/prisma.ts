import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { getServerEnv } from '@/lib/env';

declare global {
  var __hospitalityPgPool: Pool | undefined;
  var __hospitalityPrismaClient: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  const env = getServerEnv();
  const pool =
    globalThis.__hospitalityPgPool ??
    new Pool({
      connectionString: env.DATABASE_URL,
    });

  if (env.NODE_ENV !== 'production') {
    globalThis.__hospitalityPgPool = pool;
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export function getPrismaClient(): PrismaClient {
  if (globalThis.__hospitalityPrismaClient) {
    return globalThis.__hospitalityPrismaClient;
  }

  const client = createPrismaClient();
  if (process.env.NODE_ENV !== 'production') {
    globalThis.__hospitalityPrismaClient = client;
  }
  return client;
}
