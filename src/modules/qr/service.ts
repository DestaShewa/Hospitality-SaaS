import 'server-only';
import QRCode from 'qrcode';
import { getServerEnv } from '@/lib/env';

const developmentAppUrl = 'http://127.0.0.1:3000';

export function getPublicMenuUrl(slug: string, appUrl: string, menuSlug?: string): string {
  if (!slug.trim()) {
    throw new Error('A business slug is required to create a public menu URL.');
  }

  const parsedAppUrl = new URL(appUrl);
  if (parsedAppUrl.protocol !== 'https:' && parsedAppUrl.protocol !== 'http:') {
    throw new Error('APP_URL must use HTTP or HTTPS to generate a public menu URL.');
  }

  const menuPath = menuSlug ? `/${encodeURIComponent(menuSlug)}` : '';
  return new URL(`/m/${encodeURIComponent(slug)}${menuPath}`, parsedAppUrl.origin).toString();
}

export function getConfiguredPublicMenuUrl(slug: string, menuSlug?: string): string {
  const env = getServerEnv();
  const appUrl =
    env.APP_URL ??
    env.BETTER_AUTH_URL ??
    (env.NODE_ENV === 'production' ? undefined : developmentAppUrl);

  if (!appUrl) {
    throw new Error('APP_URL must be configured to generate public menu QR codes in production.');
  }

  return getPublicMenuUrl(slug, appUrl, menuSlug);
}

export async function generatePublicMenuQrPng(publicMenuUrl: string): Promise<Buffer> {
  return QRCode.toBuffer(publicMenuUrl, {
    type: 'png',
    width: 1200,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#111827',
      light: '#FFFFFFFF',
    },
  });
}

export function getQrDownloadFilename(slug: string, menuSlug?: string): string {
  const safeSlug =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'menu';

  const safeMenuSlug = menuSlug
    ? `-${menuSlug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')}`
    : '';
  return `${safeSlug}${safeMenuSlug}-menu-qr.png`;
}
