import type { Metadata } from 'next';
import { Store } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { ProfileForm } from '@/components/dashboard/profile-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Business Profile & Settings | Hospitality SaaS',
};

interface SettingsPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);

  return (
    <div className="space-y-8 pb-16">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
            <Store className="size-4" />
            <span>Slice 04 — Workspace Settings</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Business Profile &amp; Settings
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Manage public menu identity, contact details, and operational preferences for {business.nameEn}.
          </p>
        </div>
      </div>

      <ProfileForm
        business={{
          id: business.id,
          hospitalityType: business.hospitalityType,
          slug: business.slug,
          nameEn: business.nameEn,
          nameAm: business.nameAm ?? null,
          descriptionEn: business.descriptionEn ?? null,
          descriptionAm: business.descriptionAm ?? null,
          phone: business.phone ?? null,
          email: business.email ?? null,
          whatsapp: business.whatsapp ?? null,
          website: business.website ?? null,
          facebookUrl: business.facebookUrl ?? null,
          instagramUrl: business.instagramUrl ?? null,
          tiktokUrl: business.tiktokUrl ?? null,
          addressEn: business.addressEn ?? null,
          addressAm: business.addressAm ?? null,
          city: business.city ?? null,
          country: business.country ?? null,
          openingHoursText: business.openingHoursText ?? null,
          timeZone: business.timeZone,
          defaultLocale: business.defaultLocale as 'EN' | 'AM',
          status: business.status,
        }}
      />
    </div>
  );
}
