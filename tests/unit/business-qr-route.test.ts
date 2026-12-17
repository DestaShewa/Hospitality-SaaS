import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  requireAuthenticatedUserMock,
  requireBusinessContextMock,
  generatePublicMenuQrPngMock,
  getConfiguredPublicMenuUrlMock,
  getQrDownloadFilenameMock,
  menuFindFirstMock,
} = vi.hoisted(() => ({
  requireAuthenticatedUserMock: vi.fn(),
  requireBusinessContextMock: vi.fn(),
  generatePublicMenuQrPngMock: vi.fn(),
  getConfiguredPublicMenuUrlMock: vi.fn(),
  getQrDownloadFilenameMock: vi.fn(),
  menuFindFirstMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@/modules/auth/session', () => ({
  requireAuthenticatedUser: requireAuthenticatedUserMock,
}));

vi.mock('@/modules/tenancy/tenancy', () => ({
  requireBusinessContext: requireBusinessContextMock,
}));

vi.mock('@/modules/qr/service', () => ({
  generatePublicMenuQrPng: generatePublicMenuQrPngMock,
  getConfiguredPublicMenuUrl: getConfiguredPublicMenuUrlMock,
  getQrDownloadFilename: getQrDownloadFilenameMock,
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({ menu: { findFirst: menuFindFirstMock } }),
}));

import { GET } from '@/app/api/dashboard/[businessId]/qr/route';

const businessId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const params = { params: Promise.resolve({ businessId }) };

describe('Business QR API route', () => {
  beforeEach(() => {
    requireAuthenticatedUserMock.mockReset().mockResolvedValue({ user: { id: userId } });
    requireBusinessContextMock.mockReset().mockResolvedValue({
      business: { slug: 'addis-cafe' },
    });
    generatePublicMenuQrPngMock.mockReset().mockResolvedValue(Buffer.from('png'));
    getConfiguredPublicMenuUrlMock.mockReset().mockReturnValue(
      'https://hospitality.example/m/addis-cafe'
    );
    getQrDownloadFilenameMock.mockReset().mockReturnValue('addis-cafe-menu-qr.png');
    menuFindFirstMock.mockReset();
  });

  it('requires a session and membership, then returns an inline QR image', async () => {
    const response = await GET(
      new Request(`https://hospitality.example/api/dashboard/${businessId}/qr`),
      params
    );

    expect(requireBusinessContextMock).toHaveBeenCalledWith(businessId, userId);
    expect(getConfiguredPublicMenuUrlMock).toHaveBeenCalledWith('addis-cafe');
    expect(generatePublicMenuQrPngMock).toHaveBeenCalledWith(
      'https://hospitality.example/m/addis-cafe'
    );
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('content-disposition')).toBe(
      'inline; filename="addis-cafe-menu-qr.png"'
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('sets a meaningful attachment filename for PNG downloads', async () => {
    const response = await GET(
      new Request(`https://hospitality.example/api/dashboard/${businessId}/qr?download=1`),
      params
    );

    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="addis-cafe-menu-qr.png"'
    );
  });

  it('generates a menu-specific QR only for a menu in the authorized business', async () => {
    menuFindFirstMock.mockResolvedValue({ slug: 'addis-cafe-breakfast' });
    getConfiguredPublicMenuUrlMock.mockReturnValue(
      'https://hospitality.example/m/addis-cafe/addis-cafe-breakfast'
    );
    getQrDownloadFilenameMock.mockReturnValue('addis-cafe-addis-cafe-breakfast-qr.png');

    const response = await GET(
      new Request(
        `https://hospitality.example/api/dashboard/${businessId}/qr?menuId=33333333-3333-4333-8333-333333333333`
      ),
      params
    );

    expect(menuFindFirstMock).toHaveBeenCalledWith({
      where: {
        id: '33333333-3333-4333-8333-333333333333',
        businessId,
        isActive: true,
      },
      select: { slug: true },
    });
    expect(getConfiguredPublicMenuUrlMock).toHaveBeenCalledWith(
      'addis-cafe',
      'addis-cafe-breakfast'
    );
    expect(response.status).toBe(200);
  });

  it('does not generate a QR for a menu outside the business', async () => {
    menuFindFirstMock.mockResolvedValue(null);

    const response = await GET(
      new Request(
        `https://hospitality.example/api/dashboard/${businessId}/qr?menuId=33333333-3333-4333-8333-333333333333`
      ),
      params
    );

    expect(response.status).toBe(404);
    expect(generatePublicMenuQrPngMock).not.toHaveBeenCalled();
  });

  it('does not authorize QR generation when the user has no session', async () => {
    requireAuthenticatedUserMock.mockRejectedValue(new Error('Authentication required'));

    await expect(
      GET(new Request(`https://hospitality.example/api/dashboard/${businessId}/qr`), params)
    ).rejects.toThrow('Authentication required');

    expect(requireBusinessContextMock).not.toHaveBeenCalled();
    expect(generatePublicMenuQrPngMock).not.toHaveBeenCalled();
  });

  it('does not generate a QR code when membership verification fails', async () => {
    requireBusinessContextMock.mockRejectedValue(new Error('Business not found'));

    await expect(
      GET(new Request(`https://hospitality.example/api/dashboard/${businessId}/qr`), params)
    ).rejects.toThrow('Business not found');

    expect(generatePublicMenuQrPngMock).not.toHaveBeenCalled();
  });

  it('rejects malformed business identifiers before membership lookup', async () => {
    const response = await GET(
      new Request('https://hospitality.example/api/dashboard/not-a-uuid/qr'),
      { params: Promise.resolve({ businessId: 'not-a-uuid' }) }
    );

    expect(response.status).toBe(404);
    expect(requireBusinessContextMock).not.toHaveBeenCalled();
  });
});
