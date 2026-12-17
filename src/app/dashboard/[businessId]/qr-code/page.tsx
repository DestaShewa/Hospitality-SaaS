import type { Metadata } from 'next';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { BusinessQrCode } from '@/components/dashboard/business-qr-code';
import {
  getConfiguredPublicMenuUrl,
  getQrDownloadFilename,
} from '@/modules/qr/service';
import { listBusinessMenus } from '@/modules/menu/menus-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Business QR Code | Hospitality SaaS',
};

interface BusinessQrCodePageProps {
  params: Promise<{ businessId: string }>;
}

export default async function BusinessQrCodePage({ params }: BusinessQrCodePageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);
  const menus = await listBusinessMenus(businessId);
  const publicMenuUrl = getConfiguredPublicMenuUrl(business.slug);
  const qrApiUrl = `/api/dashboard/${encodeURIComponent(businessId)}/qr`;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Slice 08</p>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Business QR Code
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-stone-600">
          Download or print this code so guests can scan it and open {business.nameEn}&apos;s public
          menu.
        </p>
      </header>

      <BusinessQrCode
        businessNameEn={business.nameEn}
        businessNameAm={business.nameAm}
        publicMenuUrl={publicMenuUrl}
        qrApiUrl={qrApiUrl}
        downloadFilename={getQrDownloadFilename(business.slug)}
        menus={menus.map((menu) => ({
          id: menu.id,
          nameEn: menu.nameEn,
          isDefault: menu.isDefault,
          publicMenuUrl: getConfiguredPublicMenuUrl(
            business.slug,
            menu.isDefault ? undefined : menu.slug
          ),
          downloadFilename: getQrDownloadFilename(
            business.slug,
            menu.isDefault ? undefined : menu.slug
          ),
        }))}
      />
    </div>
  );
}
