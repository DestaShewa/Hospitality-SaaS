import { expect, test } from '@playwright/test';

const adminEmail = process.env.PLAYWRIGHT_ADMIN_EMAIL;
const adminPassword = process.env.PLAYWRIGHT_ADMIN_PASSWORD;
const regularUserEmail = process.env.PLAYWRIGHT_TEST_EMAIL;
const regularUserPassword = process.env.PLAYWRIGHT_TEST_PASSWORD;

test.describe('Platform Admin & Business Onboarding E2E', () => {
  test('redirects unauthenticated requests on /platform routes to /login', async ({ page }) => {
    await page.goto('/platform');
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform$/);

    await page.goto('/platform/businesses/new');
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform/);

    await page.goto('/platform/businesses/00000000-0000-4000-8000-000000000000');
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform/);
  });

  test('rejects unauthenticated requests to platform admin API routes', async ({ request }) => {
    const listResponse = await request.get('/api/platform/businesses');
    expect(listResponse.status()).toBe(401);

    const lookupResponse = await request.get(
      '/api/platform/owners/lookup?email=owner@example.com'
    );
    expect(lookupResponse.status()).toBe(401);

    const createResponse = await request.post('/api/platform/businesses', {
      data: {
        nameEn: 'Unauthorized Cafe',
        slug: 'unauthorized-cafe',
      },
    });
    expect([401, 403]).toContain(createResponse.status());
  });

  test('denies non-admin authenticated users from /platform routes and APIs', async ({
    page,
    request,
  }) => {
    test.skip(
      !regularUserEmail || !regularUserPassword,
      'Requires live PostgreSQL and PLAYWRIGHT_TEST_EMAIL / PLAYWRIGHT_TEST_PASSWORD'
    );

    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.getByLabel(/Email address/i).fill(regularUserEmail!);
    await page.getByLabel(/Password/i).fill(regularUserPassword!);
    await page.getByRole('button', { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/platform');
    await expect(page.getByText(/Platform administrator access required/i)).toBeVisible();

    const apiResponse = await request.get('/api/platform/businesses');
    expect(apiResponse.status()).toBe(403);
  });

  test('allows platform admin to create a business with a new owner and verify persistence', async ({
    page,
  }) => {
    test.skip(
      !adminEmail || !adminPassword,
      'Requires live PostgreSQL and PLAYWRIGHT_ADMIN_EMAIL / PLAYWRIGHT_ADMIN_PASSWORD'
    );

    const uniqueSuffix = Date.now().toString().slice(-6);
    const businessName = `Playwright Cafe ${uniqueSuffix}`;
    const businessSlug = `playwright-cafe-${uniqueSuffix}`;
    const ownerEmail = `owner-${uniqueSuffix}@playwright.local`;
    const ownerPassword = 'OwnerStrongPass123!';

    await page.goto('/login?next=%2Fplatform', { waitUntil: 'networkidle' });
    await page.getByLabel(/Email address/i).fill(adminEmail!);
    await page.getByLabel(/Password/i).fill(adminPassword!);
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/platform$/);
    await expect(page.getByRole('heading', { name: /Onboarded Businesses/i })).toBeVisible();

    await page.getByRole('link', { name: /Create Business/i }).click();
    await expect(page).toHaveURL(/\/platform\/businesses\/new$/);

    await page.getByLabel(/Business Name \(English\)/i).fill(businessName);
    await page.getByLabel(/Business Category/i).fill('Cafe');
    await expect(page.getByLabel(/URL Slug/i)).toHaveValue(businessSlug);
    await page.getByLabel(/Owner Email Address/i).fill(ownerEmail);
    await page.getByLabel(/Owner Full Name/i).fill('Playwright Owner');
    await page.getByLabel(/Initial Owner Password/i).fill(ownerPassword);

    await page.getByRole('button', { name: /Create Business & Assign Owner/i }).click();

    await expect(page).toHaveURL(/\/platform\/businesses\/[0-9a-f-]+\?created=1$/);
    await expect(page.getByText(/Business onboarded and owner assigned/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: businessName })).toBeVisible();
    await expect(page.getByText(ownerEmail)).toBeVisible();

    await page.getByRole('link', { name: /Back to Businesses/i }).click();
    await expect(page).toHaveURL(/\/platform$/);
    await expect(page.getByText(businessName)).toBeVisible();
  });
});
