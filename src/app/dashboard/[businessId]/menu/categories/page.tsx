import type { Metadata } from 'next';
import { UtensilsCrossed } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessCategories } from '@/modules/menu/categories-service';
import { CategoriesManager } from '@/components/dashboard/categories-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menu Categories | Hospitality SaaS',
};

interface CategoriesPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function CategoriesPage({ params }: CategoriesPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);
  const categories = await listBusinessCategories(businessId, false);

  const serializedCategories = categories.map((cat) => ({
    id: cat.id,
    businessId: cat.businessId,
    nameEn: cat.nameEn,
    nameAm: cat.nameAm ?? null,
    descriptionEn: cat.descriptionEn ?? null,
    descriptionAm: cat.descriptionAm ?? null,
    sortOrder: cat.sortOrder,
    isActive: cat.isActive,
    isPublished: cat.isPublished,
    isVisible: cat.isVisible,
    archivedAt: cat.archivedAt ? cat.archivedAt.toISOString() : null,
    createdAt: cat.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-8 pb-16">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <UtensilsCrossed className="size-4" />
          <span>Slice 05 — Menu Management</span>
        </div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Menu Categories
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Manage bilingual menu sections to organize dishes and beverages for {business.nameEn}.
        </p>
      </div>

      <CategoriesManager
        businessId={businessId}
        initialCategories={serializedCategories}
        userRole={role}
      />
    </div>
  );
}
