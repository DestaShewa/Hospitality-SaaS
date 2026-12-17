'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Check, Clipboard, Download, Printer, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface BusinessQrCodeProps {
  businessNameEn: string;
  businessNameAm: string | null;
  publicMenuUrl: string;
  qrApiUrl: string;
  downloadFilename: string;
  menus: Array<{
    id: string;
    nameEn: string;
    isDefault: boolean;
    publicMenuUrl: string;
    downloadFilename: string;
  }>;
}

export function BusinessQrCode({
  businessNameEn,
  businessNameAm,
  publicMenuUrl,
  qrApiUrl,
  downloadFilename,
  menus,
}: BusinessQrCodeProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [imageState, setImageState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [imageRetry, setImageRetry] = useState(0);
  const [selectedMenuId, setSelectedMenuId] = useState(
    menus.find((menu) => menu.isDefault)?.id ?? menus[0]?.id ?? ''
  );
  const selectedMenu = menus.find((menu) => menu.id === selectedMenuId);
  const selectedQrApiUrl =
    selectedMenu && !selectedMenu.isDefault
      ? `${qrApiUrl}?menuId=${encodeURIComponent(selectedMenu.id)}`
      : qrApiUrl;
  const selectedPublicMenuUrl = selectedMenu?.publicMenuUrl ?? publicMenuUrl;
  const selectedDownloadFilename = selectedMenu?.downloadFilename ?? downloadFilename;

  async function copyMenuUrl() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable.');
      }

      await navigator.clipboard.writeText(selectedPublicMenuUrl);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  function retryImage() {
    setImageState('loading');
    setImageRetry((attempt) => attempt + 1);
  }

  const imageUrl = `${selectedQrApiUrl}${selectedQrApiUrl.includes('?') ? '&' : '?'}retry=${imageRetry}`;
  const downloadUrl = `${selectedQrApiUrl}${selectedQrApiUrl.includes('?') ? '&' : '?'}download=1`;

  return (
    <Card className="border border-stone-200 bg-white shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-stone-100 text-stone-900">
            <QrCode className="size-5" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="text-lg font-semibold text-stone-900">
              {businessNameEn}
            </CardTitle>
            <CardDescription className="text-sm text-stone-600">
              A high-resolution QR code for your public menu.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-5">
          {menus.length > 1 && (
            <label className="block space-y-1.5 text-sm font-medium">
              Menu
              <select
                value={selectedMenuId}
                onChange={(event) => {
                  setSelectedMenuId(event.target.value);
                  setImageState('loading');
                  setImageRetry(0);
                  setCopyState('idle');
                }}
                className="h-10 w-full rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-800"
              >
                {menus.map((menu) => (
                  <option key={menu.id} value={menu.id}>{menu.nameEn}</option>
                ))}
              </select>
            </label>
          )}
          <div>
            <label
              htmlFor="public-menu-url"
              className="text-sm font-semibold text-stone-800"
            >
              Public menu URL
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="public-menu-url"
                readOnly
                value={selectedPublicMenuUrl}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 text-sm text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
              />
              <Button type="button" variant="outline" onClick={copyMenuUrl}>
                {copyState === 'copied' ? (
                  <Check aria-hidden="true" />
                ) : (
                  <Clipboard aria-hidden="true" />
                )}
                Copy link
              </Button>
            </div>
            <p
              aria-live="polite"
              role={copyState === 'failed' ? 'alert' : 'status'}
              className={`mt-2 min-h-5 text-sm ${
                copyState === 'failed' ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {copyState === 'copied'
                ? 'Menu link copied.'
                : copyState === 'failed'
                  ? 'Could not copy the link. Select and copy the URL above.'
                  : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 qr-print-hide">
            <a
              href={downloadUrl}
              download={selectedDownloadFilename}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              <Download className="size-4" aria-hidden="true" />
              Download PNG
            </a>
            <Button type="button" variant="outline" onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              Print QR code
            </Button>
          </div>

          <div className="space-y-1 text-sm leading-6 text-stone-600 qr-print-hide">
            <p>Place the printed code where guests can scan it with their phone camera.</p>
            <p>
              The code opens the public menu directly and stays valid when the menu content
              changes.
            </p>
          </div>
        </div>

        <div
          className="qr-print-panel flex min-h-80 flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-5 text-center"
          data-testid="qr-print-panel"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 qr-print-hide">
            Scan to view menu
          </p>
          {businessNameAm && (
            <p className="mb-2 mt-1 text-sm text-stone-600" lang="am">
              {businessNameAm}
            </p>
          )}
          {imageState === 'loading' && (
            <div
              role="status"
              aria-label="Generating QR code"
              className="my-4 size-64 animate-pulse rounded-xl bg-stone-100"
            />
          )}
          {imageState === 'failed' ? (
            <div className="my-4 max-w-xs text-sm text-rose-700" role="alert">
              <p>QR code preview couldn’t be loaded.</p>
              <button
                type="button"
                onClick={retryImage}
                className="mt-2 font-semibold underline underline-offset-2 qr-print-hide"
              >
                Try again
              </button>
            </div>
          ) : (
            <Image
              key={imageUrl}
              src={imageUrl}
              alt={`QR code for ${businessNameEn} public menu`}
              width={320}
              height={320}
              unoptimized
              onLoad={() => setImageState('ready')}
              onError={() => setImageState('failed')}
              className={`my-4 size-64 max-w-full object-contain ${
                imageState === 'loading' ? 'sr-only' : ''
              }`}
            />
          )}
          <p className="qr-print-business-name text-lg font-semibold text-stone-900">
            {businessNameEn}
          </p>
          <p className="mt-1 break-all text-xs text-stone-600">{selectedPublicMenuUrl}</p>
          <p className="mt-3 text-[11px] text-stone-500 qr-print-hide">
            Keep the full code and white border visible when printing.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
