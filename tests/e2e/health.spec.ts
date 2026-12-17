import { expect, test } from '@playwright/test';

test.describe('Health endpoint smoke test', () => {
  test('GET /api/health returns expected service contract and valid ISO timestamp', async ({
    request,
  }) => {
    const response = await request.get('/api/health');

    expect(response.status()).toBe(200);

    const payload = await response.json();

    expect(payload.status).toBe('ok');
    expect(payload.service).toBe('hospitality-saas');
    expect(payload.framework).toBe('nextjs-app-router');
    expect(typeof payload.timestamp).toBe('string');

    const parsedDate = new Date(payload.timestamp);
    expect(Number.isNaN(parsedDate.getTime())).toBe(false);
    expect(parsedDate.toISOString()).toBe(payload.timestamp);
  });

  test('GET /api/ready exposes database readiness without internal connection details', async ({
    request,
  }) => {
    const response = await request.get('/api/ready');
    const payload = await response.text();

    expect([200, 503]).toContain(response.status());
    expect(payload).not.toMatch(/postgres(?:ql)?:\/\/|password=/i);
    if (response.status() === 200) {
      expect(payload).toContain('"status":"ready"');
      expect(payload).toContain('"database":"ok"');
    } else {
      expect(payload).toContain('"status":"unavailable"');
      expect(payload).toContain('"database":"unavailable"');
    }
  });
});
