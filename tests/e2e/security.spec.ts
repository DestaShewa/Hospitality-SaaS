import { expect, test } from '@playwright/test';

test.describe('Security boundary smoke tests', () => {
  test('redirects unauthenticated account security page to sign-in', async ({ page }) => {
    await page.goto('/account/security');

    await expect(page).toHaveURL(/\/login$/);
  });

  test('rejects cross-origin guest request and password mutations before processing', async ({
    request,
  }) => {
    const guestRequestResponse = await request.post('/api/public/menus/pilot-demo-cafe/requests', {
      headers: { Origin: 'https://attacker.example' },
      data: { menuSlug: 'main-menu', type: 'ASSISTANCE' },
    });
    expect(guestRequestResponse.status()).toBe(403);

    const passwordResponse = await request.post('/api/account/password', {
      headers: { Origin: 'https://attacker.example' },
      data: {
        currentPassword: 'ExistingPass123!',
        newPassword: 'NewStrongPass456!',
        confirmPassword: 'NewStrongPass456!',
      },
    });
    expect(passwordResponse.status()).toBe(403);
  });
});
