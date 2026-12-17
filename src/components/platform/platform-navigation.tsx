'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navigationItems = [
  { href: '/platform', label: 'Businesses' },
  { href: '/platform/businesses/new', label: 'New Business' },
  { href: '/platform/users', label: 'Users' },
] as const;

export function PlatformNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Platform administration"
      className="flex flex-wrap items-center gap-1"
    >
      {navigationItems.map((item) => {
        const exactMatch = pathname === item.href;
        const sectionMatch =
          item.href === '/platform' &&
          pathname.startsWith('/platform/businesses/') &&
          pathname !== '/platform/businesses/new';
        const active = exactMatch || sectionMatch;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={exactMatch ? 'page' : sectionMatch ? 'location' : undefined}
            className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              active
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
