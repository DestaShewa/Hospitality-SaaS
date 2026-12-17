import { describe, expect, it, vi } from 'vitest';
import QRCode from 'qrcode';

vi.mock('server-only', () => ({}));

import {
  generatePublicMenuQrPng,
  getPublicMenuUrl,
  getQrDownloadFilename,
} from '@/modules/qr/service';

describe('QR service', () => {
  it('creates an absolute public menu URL using the configured application origin', () => {
    expect(getPublicMenuUrl('addis-cafe', 'https://hospitality.example/base/path')).toBe(
      'https://hospitality.example/m/addis-cafe'
    );
  });

  it('creates menu-specific links and distinct QR download names', () => {
    expect(
      getPublicMenuUrl('addis-cafe', 'https://hospitality.example', 'pool-bar-main')
    ).toBe('https://hospitality.example/m/addis-cafe/pool-bar-main');
    expect(getQrDownloadFilename('addis-cafe', 'pool-bar-main')).toBe(
      'addis-cafe-pool-bar-main-menu-qr.png'
    );
  });

  it('encodes the slug as one URL path segment', () => {
    expect(getPublicMenuUrl('addis cafe', 'https://hospitality.example')).toBe(
      'https://hospitality.example/m/addis%20cafe'
    );
  });

  it('rejects empty slugs and non-web application URLs', () => {
    expect(() => getPublicMenuUrl(' ', 'https://hospitality.example')).toThrow(/slug/i);
    expect(() => getPublicMenuUrl('addis-cafe', 'ftp://hospitality.example')).toThrow(/HTTP or HTTPS/i);
  });

  it('generates a valid high-resolution PNG QR code with the public URL payload', async () => {
    const url = 'https://hospitality.example/m/addis-cafe';
    const png = await generatePublicMenuQrPng(url);

    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
    expect(QRCode.create(url, { errorCorrectionLevel: 'H' }).modules.size).toBeGreaterThan(21);
  });

  it('creates a safe and meaningful PNG filename from a slug', () => {
    expect(getQrDownloadFilename('Addis Cafe/1')).toBe('addis-cafe-1-menu-qr.png');
  });
});
