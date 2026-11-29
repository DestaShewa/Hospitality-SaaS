import { expect, test } from '@playwright/test';

const testEmail = process.env.PLAYWRIGHT_TEST_EMAIL;
const testPassword = process.env.PLAYWRIGHT_TEST_PASSWORD;

test.describe('Authentication & Session baseline E2E', () => {
  test('redirects unauthenticated /dashboard requests to /login', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/Sign in to Hospitality SaaS/i)).toBeVisible();
  });

  test('/login renders accessible credentials form with client validation and no registration UI', async ({
    page,
  }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });

    const emailInput = page.getByLabel(/Email address/i);
    const passwordInput = page.getByLabel(/Password/i);

    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign in/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /sign up|register|forgot/i })).toHaveCount(0);

    await emailInput.fill('bad-email');
    await passwordInput.fill('short');
    await expect(emailInput).toHaveValue('bad-email');
    await expect(passwordInput).toHaveValue('short');
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page.getByText(/Please enter a valid email address/i)).toBeVisible();
    await expect(page.getByText(/Password must be at least 8 characters/i)).toBeVisible();
  });

  test('full PostgreSQL-backed login, protected dashboard persistence, and logout flow', async ({
    page,
  }) => {
    test.skip(
      !testEmail || !testPassword,
      'Requires live PostgreSQL, BETTER_AUTH_SECRET, and PLAYWRIGHT_TEST_EMAIL / PLAYWRIGHT_TEST_PASSWORD'
    );

    await page.goto('/login');
    await page.getByLabel(/Email address/i).fill(testEmail!);
    await page.getByLabel(/Password/i).fill('WrongPassword123!');
    await page.getByRole('button', { name: /Sign in/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Invalid email or password/i);

    await page.getByLabel(/Password/i).fill(testPassword!);
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/Workspace Dashboard/i)).toBeVisible();
    await expect(page.getByText(testEmail!)).toBeVisible();

    // Authenticated user visiting /login is redirected to /dashboard
    await page.goto('/login');
    await expect(page).toHaveURL(/\/dashboard$/);

    // Sign out clears session cookie & PostgreSQL row, blocking /dashboard again
    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  });
});
