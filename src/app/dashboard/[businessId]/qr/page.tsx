import type { Metadata } from 'next';
import { QrCode } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'QR Code Export | Hospitality SaaS',
};

interface QrPlaceholderPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function QrPlaceholderPage({ params }: QrPlaceholderPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Slice 08</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
          Business QR Code &amp; Table Cards
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Generate printable QR codes linking to <code className="font-mono text-stone-800">/m/{business.slug}</code>.
        </p>
      </div>

      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-stone-100 text-stone-900">
              <QrCode className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-stone-900">Coming in Slice 08</CardTitle>
              <CardDescription className="text-sm text-stone-600">
                SVG and PNG table card export for your restaurant tables.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-2 text-sm text-stone-600">
          <p>
            Dinners scan the table QR code to open the bilingual digital menu instantly without downloading an app.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
