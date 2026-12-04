import { expect, test } from '@playwright/test';

test('requires authentication to open the business QR management page', async ({ page }) => {
  const response = await page.goto(
    '/dashboard/11111111-1111-4111-8111-111111111111/qr-code'
  );

  expect(response).not.toBeNull();
  await expect(page).toHaveURL(/\/login$/);
});
