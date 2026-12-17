import type { Metadata } from 'next';
import { Utensils } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessCategories } from '@/modules/menu/categories-service';
import { listBusinessMenuItems } from '@/modules/menu/items-service';
import { MenuItemsManager } from '@/components/dashboard/menu-items-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menu Items | Hospitality SaaS',
};

interface MenuItemsPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function MenuItemsPage({ params }: MenuItemsPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);

  const [categories, items] = await Promise.all([
    listBusinessCategories(businessId, false),
    listBusinessMenuItems(businessId, { includeArchived: false }),
  ]);

  const serializedCategories = categories.map((c) => ({
    id: c.id,
    nameEn: c.nameEn,
    nameAm: c.nameAm ?? null,
    sortOrder: c.sortOrder,
    menuNameEn: c.menu.nameEn,
  }));

  const serializedItems = items.map((item) => ({
    id: item.id,
    businessId: item.businessId,
    categoryId: item.categoryId,
    nameEn: item.nameEn,
    nameAm: item.nameAm ?? null,
    descriptionEn: item.descriptionEn ?? null,
    descriptionAm: item.descriptionAm ?? null,
    price: item.price.toString(),
    currency: item.currency,
    imageUrl: item.imageUrl ?? null,
    isAvailable: item.isAvailable,
    isPublished: item.isPublished,
    sortOrder: item.sortOrder,
    category: {
      id: item.category.id,
      nameEn: item.category.nameEn,
      nameAm: item.category.nameAm ?? null,
      menuNameEn: item.category.menu.nameEn,
    },
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-8 pb-16">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <Utensils className="size-4" />
          <span>Slice 06 — Menu Management</span>
        </div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Menu Items
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Manage dishes, beverages, prices, and real-time availability for {business.nameEn}.
        </p>
      </div>

      <MenuItemsManager
        businessId={businessId}
        categories={serializedCategories}
        initialItems={serializedItems}
      />
    </div>
  );
}
