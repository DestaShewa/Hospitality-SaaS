'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ConciergeBell,
  Globe,
  LayoutDashboard,
  MessageSquareText,
  QrCode,
  Settings,
  Store,
  Users,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardNavProps {
  businessId: string;
  businessSlug: string;
}

export function DashboardNav({ businessId, businessSlug }: DashboardNavProps) {
  const pathname = usePathname();

  const navItems = [
    {
      title: 'Overview',
      href: `/dashboard/${businessId}`,
      icon: LayoutDashboard,
      badge: null,
      exact: true,
    },
    {
      title: 'Business Profile',
      href: `/dashboard/${businessId}/settings`,
      icon: Store,
      badge: null,
      exact: true,
    },
    {
      title: 'Menus',
      href: `/dashboard/${businessId}/menus`,
      icon: UtensilsCrossed,
      badge: null,
      exact: true,
    },
    {
      title: 'Menu Categories',
      href: `/dashboard/${businessId}/menu/categories`,
      icon: UtensilsCrossed,
      badge: null,
      exact: false,
    },
    {
      title: 'Menu Items',
      href: `/dashboard/${businessId}/menu/items`,
      icon: Utensils,
      badge: null,
      exact: false,
    },
    {
      title: 'Public QR Menu',
      href: `/m/${businessSlug}`,
      icon: Globe,
      badge: 'Live',
      external: true,
      exact: true,
    },
    {
      title: 'QR Code Export',
      href: `/dashboard/${businessId}/qr-code`,
      icon: QrCode,
      badge: null,
      exact: true,
    },
    {
      title: 'Customer Feedback',
      href: `/dashboard/${businessId}/feedback`,
      icon: MessageSquareText,
      badge: null,
      exact: false,
    },
    {
      title: 'Guest Requests',
      href: `/dashboard/${businessId}/requests`,
      icon: ConciergeBell,
      badge: null,
      exact: false,
    },
    {
      title: 'Staff Management',
      href: `/dashboard/${businessId}/staff`,
      icon: Users,
      badge: null,
      exact: true,
    },
    {
      title: 'Daily Analytics',
      href: `/dashboard/${businessId}/analytics`,
      icon: BarChart3,
      badge: null,
      exact: true,
    },
    {
      title: 'Workspace Settings',
      href: `/dashboard/${businessId}/settings`,
      icon: Settings,
      badge: null,
      exact: false,
    },
  ];

  return (
    <nav className="space-y-1 px-3 py-4">
      {navItems.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname?.startsWith(item.href) && item.href !== `/dashboard/${businessId}`;
        const Icon = item.icon;

        if (item.external) {
          return (
            <a
              key={item.title}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
            >
              <div className="flex items-center gap-3">
                <Icon className="size-4 text-stone-500" />
                <span>{item.title}</span>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                {item.badge}
              </span>
            </a>
          );
        }

        return (
          <Link
            key={item.title}
            href={item.href}
            className={cn(
              'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            )}
          >
            <div className="flex items-center gap-3">
              <Icon className={cn('size-4', isActive ? 'text-white' : 'text-stone-500')} />
              <span>{item.title}</span>
            </div>
            {item.badge && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                  isActive
                    ? 'bg-stone-800 text-stone-200 border border-stone-700'
                    : 'bg-stone-100 text-stone-600 border border-stone-200'
                )}
              >
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
