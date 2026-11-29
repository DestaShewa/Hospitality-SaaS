import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/modules/auth/auth';

export const dynamic = 'force-dynamic';

export const { GET, POST } = toNextJsHandler((request: Request) =>
  getAuth().handler(request)
);
