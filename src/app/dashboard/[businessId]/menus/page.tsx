import type { Metadata } from 'next';
import { UtensilsCrossed } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessMenus } from '@/modules/menu/menus-service';
import { MenuManager } from '@/components/dashboard/menu-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menus | Hospitality SaaS',
};

export default async function MenusPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);
  const menus = await listBusinessMenus(businessId);

  return (
    <div className="space-y-6 pb-16">
      <header>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <UtensilsCrossed className="size-4" />
          <span>Menu Management</span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Menus
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Organize breakfast, lunch, drinks, and other menus for {business.nameEn}.
        </p>
      </header>

      <MenuManager
        businessId={businessId}
        businessSlug={business.slug}
        menus={menus.map((menu) => ({
          id: menu.id,
          slug: menu.slug,
          nameEn: menu.nameEn,
          nameAm: menu.nameAm,
          type: menu.type,
          currency: menu.currency,
          isDefault: menu.isDefault,
          availability: menu.availability.map((hours) => ({
            dayOfWeek: hours.dayOfWeek,
            opensAt: hours.opensAt,
            closesAt: hours.closesAt,
            isClosed: hours.isClosed,
          })),
        }))}
      />
    </div>
  );
}
