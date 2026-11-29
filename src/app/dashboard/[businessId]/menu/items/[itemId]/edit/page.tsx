import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Utensils } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessCategories } from '@/modules/menu/categories-service';
import { getMenuItem } from '@/modules/menu/items-service';
import { MenuItemForm } from '@/components/dashboard/menu-item-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit Menu Item | Hospitality SaaS',
};

interface EditMenuItemPageProps {
  params: Promise<{ businessId: string; itemId: string }>;
}

export default async function EditMenuItemPage({ params }: EditMenuItemPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId, itemId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);

  if (role === 'STAFF') {
    redirect(`/dashboard/${businessId}/menu/items`);
  }

  const [item, categories] = await Promise.all([
    getMenuItem(businessId, itemId),
    listBusinessCategories(businessId, false),
  ]);

  if (!item) {
    notFound();
  }

  const serializedCategories = categories.map((c) => ({
    id: c.id,
    nameEn: c.nameEn,
    nameAm: c.nameAm ?? null,
  }));

  const initialData = {
    id: item.id,
    categoryId: item.categoryId,
    nameEn: item.nameEn,
    nameAm: item.nameAm ?? null,
    descriptionEn: item.descriptionEn ?? null,
    descriptionAm: item.descriptionAm ?? null,
    price: item.price.toString(),
    imageUrl: item.imageUrl ?? null,
    isAvailable: item.isAvailable,
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex items-center gap-4">
        <Link
          href={`/dashboard/${businessId}/menu/items`}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
            <Utensils className="size-3.5" />
            <span>Menu Management</span>
          </div>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-stone-900">
            Edit Menu Item
          </h2>
          <p className="text-xs text-stone-500">
            Update pricing, descriptions, and category for {business.nameEn}.
          </p>
        </div>
      </div>

      <MenuItemForm
        businessId={businessId}
        categories={serializedCategories}
        initialData={initialData}
        mode="edit"
      />
    </div>
  );
}
