import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryRawMock = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({ $queryRaw: queryRawMock }),
}));

import { GET } from '@/app/api/ready/route';

describe('Readiness endpoint', () => {
  beforeEach(() => queryRawMock.mockReset());

  it('reports readiness only after the database responds', async () => {
    queryRawMock.mockResolvedValue([{ '?column?': 1 }]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({
      status: 'ready',
      service: 'hospitality-saas',
      checks: { database: 'ok' },
    });
    expect(queryRawMock).toHaveBeenCalledOnce();
  });

  it('returns a sanitized unavailable response when the database is down', async () => {
    queryRawMock.mockImplementation(() => {
      return Promise.reject('postgres://secret-user:secret-password@db');
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const response = await GET();
      const payload = await response.text();

      expect(response.status).toBe(503);
      expect(payload).not.toContain('secret-password');
      expect(payload).toContain('"database":"unavailable"');
      expect(consoleError).toHaveBeenCalledWith(
        'Database readiness check failed.',
        { errorName: 'UnknownError' }
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});
