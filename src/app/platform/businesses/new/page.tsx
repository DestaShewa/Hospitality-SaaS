import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { CreateBusinessForm } from '@/components/platform/create-business-form';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { getPlatformAdminContext } from '@/modules/admin/authz';

export const dynamic = 'force-dynamic';

export default async function NewBusinessPage() {
  const context = await getPlatformAdminContext({ nextPath: '/platform/businesses/new' });
  if (!context.authorized) {
    return <PlatformForbidden userEmail={context.session.user.email} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/platform" className="hover:text-foreground">
          Businesses
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">New Business</span>
      </nav>

      <CreateBusinessForm />
    </div>
  );
}
