import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FolderPlus, Plus, Utensils } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessCategories } from '@/modules/menu/categories-service';
import { MenuItemForm } from '@/components/dashboard/menu-item-form';
import { Card } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Menu Item | Hospitality SaaS',
};

interface CreateMenuItemPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function CreateMenuItemPage({ params }: CreateMenuItemPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);

  if (role === 'STAFF') {
    redirect(`/dashboard/${businessId}/menu/items`);
  }

  const categories = await listBusinessCategories(businessId, false);

  const serializedCategories = categories.map((c) => ({
    id: c.id,
    nameEn: c.nameEn,
    nameAm: c.nameAm ?? null,
  }));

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
            New Menu Item
          </h2>
          <p className="text-xs text-stone-500">
            Add a dish or beverage to the menu for {business.nameEn}.
          </p>
        </div>
      </div>

      {serializedCategories.length === 0 ? (
        <Card className="border border-amber-200 bg-amber-50/50 p-8 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <FolderPlus className="size-6" />
          </div>
          <h4 className="mt-4 text-base font-semibold text-stone-900">Categories Required</h4>
          <p className="mt-1 text-sm text-stone-600 max-w-sm mx-auto">
            You must create at least one menu category before you can add dishes or beverages.
          </p>
          <div className="mt-6">
            <Link
              href={`/dashboard/${businessId}/menu/categories/new`}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-medium text-white hover:bg-stone-800"
            >
              <Plus className="size-4 mr-1.5" />
              <span>Create Category First</span>
            </Link>
          </div>
        </Card>
      ) : (
        <MenuItemForm
          businessId={businessId}
          categories={serializedCategories}
          mode="create"
        />
      )}
    </div>
  );
}
