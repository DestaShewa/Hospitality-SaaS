import { beforeEach, describe, expect, it, vi } from 'vitest';

const { resolvePublicMenuMock } = vi.hoisted(() => ({
  resolvePublicMenuMock: vi.fn(),
}));

vi.mock('@/modules/menu/public-menu-service', () => ({
  resolvePublicMenu: resolvePublicMenuMock,
}));

import { GET } from '@/app/api/public/menus/[slug]/route';

describe('Public menu API route', () => {
  beforeEach(() => {
    resolvePublicMenuMock.mockReset();
  });

  it('serves an active menu without requiring a session', async () => {
    const menu = {
      business: { slug: 'addis-cafe', nameEn: 'Addis Cafe' },
      categories: [],
    };
    resolvePublicMenuMock.mockResolvedValue({ kind: 'menu', menu });

    const response = await GET(
      new Request('https://example.test/api/public/menus/addis-cafe'),
      { params: Promise.resolve({ slug: 'addis-cafe' }) }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: menu });
    expect(resolvePublicMenuMock).toHaveBeenCalledWith('addis-cafe');
  });

  it('returns a generic not-found response for ineligible businesses', async () => {
    resolvePublicMenuMock.mockResolvedValue({ kind: 'not-found' });

    const response = await GET(
      new Request('https://example.test/api/public/menus/suspended-cafe'),
      { params: Promise.resolve({ slug: 'suspended-cafe' }) }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'MENU_NOT_FOUND', message: 'Menu not found.' },
    });
  });

  it('redirects old slugs to the canonical menu endpoint', async () => {
    resolvePublicMenuMock.mockResolvedValue({ kind: 'redirect', slug: 'addis-cafe' });

    const response = await GET(
      new Request('https://example.test/api/public/menus/old-cafe'),
      { params: Promise.resolve({ slug: 'old-cafe' }) }
    );

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(
      'https://example.test/api/public/menus/addis-cafe'
    );
  });
});
