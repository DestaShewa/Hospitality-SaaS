import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BarChart3,
  Globe,
  MessageSquareText,
  QrCode,
  Store,
  Users,
  Utensils,
  UtensilsCrossed,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

interface BusinessDashboardPageProps {
  params: Promise<{ businessId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Business Dashboard | Hospitality SaaS',
  };
}

export default async function BusinessDashboardPage({ params }: BusinessDashboardPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);

  const ownerMembership = business.memberships[0];
  const ownerName = ownerMembership?.user?.name ?? 'Assigned Owner';

  const roadmapFeatures = [
    {
      title: 'Business Profile & Settings',
      description: 'Manage bilingual names, descriptions, contact info, operating hours, and custom slugs.',
      href: `/dashboard/${businessId}/settings`,
      icon: Store,
      slice: 'Slice 04',
      status: 'Active',
    },
    {
      title: 'Menu Categories',
      description: 'Organize dishes and beverages into bilingual menu categories with custom ordering.',
      href: `/dashboard/${businessId}/menu/categories`,
      icon: UtensilsCrossed,
      slice: 'Slice 05',
      status: 'Active',
    },
    {
      title: 'Menu Items',
      description: 'Manage dishes, beverages, decimal pricing in ETB, and live availability.',
      href: `/dashboard/${businessId}/menu/items`,
      icon: Utensils,
      slice: 'Slice 06',
      status: 'Active',
    },
    {
      title: 'QR Code Export',
      description: 'Generate high-resolution printable table QR codes linking directly to your public digital menu.',
      href: `/dashboard/${businessId}/qr`,
      icon: QrCode,
      slice: 'Slice 08',
      status: 'Coming in Slice 08',
    },
    {
      title: 'Customer Feedback',
      description: 'Review anonymous diner ratings (1–5 stars) and comments with status triage.',
      href: `/dashboard/${businessId}/feedback`,
      icon: MessageSquareText,
      slice: 'Slice 09-10',
      status: 'Coming in Slices 09–10',
    },
    {
      title: 'Staff Management',
      description: 'Invite managers and staff members with secure 7-day tokenized invitation links.',
      href: `/dashboard/${businessId}/staff`,
      icon: Users,
      slice: 'Slice 11',
      status: 'Coming in Slice 11',
    },
    {
      title: 'Daily Analytics',
      description: 'Track daily menu views, feedback totals, and average rating summaries.',
      href: `/dashboard/${businessId}/analytics`,
      icon: BarChart3,
      slice: 'Slice 12',
      status: 'Coming in Slice 12',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
              <ShieldCheck className="size-4" aria-hidden="true" />
              <span>Workspace Overview — {role} Access</span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
              Welcome to {business.nameEn}
            </h2>
            {business.nameAm && (
              <p className="text-base text-stone-600 font-normal" lang="am">
                {business.nameAm}
              </p>
            )}
            <p className="text-sm leading-relaxed text-stone-600 max-w-2xl">
              Your business workspace is secured with tenant isolation and server-verified PostgreSQL membership. Use the navigation below to preview upcoming platform features.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`/m/${business.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 transition"
            >
              <Globe className="size-4 mr-2" />
              <span>View Public Menu</span>
              <ExternalLink className="size-3.5 ml-1.5 opacity-70" />
            </a>
          </div>
        </div>

        <div className="mt-6 grid gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-3">
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Operational Status</span>
            <p className="mt-1">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  business.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : business.status === 'SUSPENDED'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {business.status}
              </span>
            </p>
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Assigned Owner</span>
            <p className="mt-1 text-sm font-medium text-stone-900">{ownerName}</p>
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Public Slug</span>
            <p className="mt-1 font-mono text-sm text-stone-900">/m/{business.slug}</p>
          </div>
        </div>
      </div>

      {/* Roadmap Feature Preview Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-stone-900">
              Workspace Modules &amp; Roadmap
            </h3>
            <p className="text-sm text-stone-600">
              Features scheduled across subsequent vertical slices of the platform.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roadmapFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="border border-stone-200 bg-white shadow-sm flex flex-col justify-between">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-stone-100 text-stone-800">
                      <Icon className="size-4" />
                    </div>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600 border border-stone-200">
                      {feature.slice}
                    </span>
                  </div>
                  <CardTitle className="text-base font-semibold text-stone-900">
                    {feature.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-0 flex-1 flex flex-col justify-between">
                  <CardDescription className="text-xs leading-relaxed text-stone-600">
                    {feature.description}
                  </CardDescription>
                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-amber-700">{feature.status}</span>
                    <Link
                      href={feature.href}
                      className="inline-flex items-center justify-center rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      Inspect
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
