import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { CreateCategoryForm } from '@/components/dashboard/create-category-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Menu Category | Hospitality SaaS',
};

interface CreateCategoryPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function CreateCategoryPage({ params }: CreateCategoryPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);

  if (role === 'STAFF') {
    redirect(`/dashboard/${businessId}/menu/categories`);
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex items-center gap-4">
        <Link
          href={`/dashboard/${businessId}/menu/categories`}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
            <UtensilsCrossed className="size-3.5" />
            <span>Menu Management</span>
          </div>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-stone-900">
            New Menu Category
          </h2>
          <p className="text-xs text-stone-500">
            Add a new section to organize dishes for {business.nameEn}.
          </p>
        </div>
      </div>

      <CreateCategoryForm businessId={businessId} />
    </div>
  );
}
