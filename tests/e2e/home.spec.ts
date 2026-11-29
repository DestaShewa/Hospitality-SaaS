import { expect, test } from '@playwright/test';

test.describe('Home page smoke test', () => {
  test('renders title, main heading, bilingual English/Amharic copy, and health link', async ({
    page,
  }) => {
    const response = await page.goto('/');

    expect(response).not.toBeNull();
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('Hospitality SaaS');

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /Digital QR Menus & Guest Experience Platform/i,
      })
    ).toBeVisible();

    await expect(page.getByRole('heading', { level: 2, name: 'English' })).toBeVisible();
    await expect(
      page.getByText(/Bilingual digital menus, business workspaces, and anonymous guest feedback\./i)
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { level: 2, name: 'አማርኛ (Amharic)' })
    ).toBeVisible();
    await expect(
      page.getByText(/ለምግብ ቤቶች እና ካፌዎች የQR ዲጂታል ሜኑ እና የእንግዳ አስተያየት መድረክ።/)
    ).toBeVisible();

    const healthLink = page.getByRole('link', { name: /Check Health Endpoint/i });
    await expect(healthLink).toBeVisible();
    await expect(healthLink).toHaveAttribute('href', '/api/health');
  });
});
