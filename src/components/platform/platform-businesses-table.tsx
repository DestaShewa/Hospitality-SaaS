'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Building2, Plus, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { BusinessStatusValue, PlatformBusinessSummary } from '@/modules/admin/schemas';
import { BusinessStatusIndicator } from './status-indicator';

type StatusFilter = 'ALL' | BusinessStatusValue;

const FILTER_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

function formatCreatedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

interface PlatformBusinessesTableProps {
  businesses: PlatformBusinessSummary[];
}

export function PlatformBusinessesTable({ businesses }: PlatformBusinessesTableProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filteredBusinesses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return businesses.filter((business) => {
      if (statusFilter !== 'ALL' && business.status !== statusFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const ownerMatches = business.owners.some(
        (owner) =>
          owner.name.toLowerCase().includes(normalizedQuery) ||
          owner.email.toLowerCase().includes(normalizedQuery)
      );

      return (
        business.nameEn.toLowerCase().includes(normalizedQuery) ||
        (business.nameAm ?? '').toLowerCase().includes(normalizedQuery) ||
        business.slug.toLowerCase().includes(normalizedQuery) ||
        ownerMatches
      );
    });
  }, [businesses, query, statusFilter]);

  if (businesses.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700">
          <Building2 className="size-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-stone-900">
          No businesses onboarded yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
          Create the first restaurant or café workspace and assign its owner account to begin
          onboarding.
        </p>
        <div className="mt-6">
          <Link
            href="/platform/businesses/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white transition hover:bg-stone-800"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Business</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-stone-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-stone-200 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search business, slug, or owner..."
            aria-label="Search businesses"
            className="h-9 border-stone-300 bg-white pl-9 text-sm text-stone-900 placeholder:text-stone-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by status">
          {FILTER_OPTIONS.map((option) => {
            const isActive = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatusFilter(option.value)}
                aria-pressed={isActive}
                className={`h-8 rounded-md px-3 text-xs font-medium transition ${
                  isActive
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredBusinesses.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-stone-600">
          No businesses match the current search or status filter.
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-medium uppercase tracking-wider text-stone-500">
                  <th className="px-5 py-3">Business</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned Owner</th>
                  <th className="px-4 py-3 text-right">Created</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredBusinesses.map((business) => {
                  const primaryOwner = business.owners[0] ?? null;

                  return (
                    <tr
                      key={business.id}
                      className="transition-colors hover:bg-stone-50/80"
                    >
                      <td className="px-5 py-3.5 align-middle">
                        <Link
                          href={`/platform/businesses/${business.id}`}
                          className="font-medium text-stone-900 hover:underline"
                        >
                          {business.nameEn}
                        </Link>
                        {business.nameAm ? (
                          <div className="mt-0.5 text-xs text-stone-500" lang="am">
                            {business.nameAm}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 align-middle font-mono text-xs text-stone-600">
                        /{business.slug}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <BusinessStatusIndicator status={business.status} />
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        {primaryOwner ? (
                          <div>
                            <div className="font-medium text-stone-900">{primaryOwner.name}</div>
                            <div className="text-xs text-stone-500">{primaryOwner.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-500">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle font-mono text-xs tabular-nums text-stone-600">
                        {formatCreatedDate(business.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right align-middle">
                        <Link
                          href={`/platform/businesses/${business.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-stone-700 hover:text-stone-900"
                        >
                          <span>View</span>
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-stone-100 md:hidden">
            {filteredBusinesses.map((business) => {
              const primaryOwner = business.owners[0] ?? null;

              return (
                <li key={business.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/platform/businesses/${business.id}`}
                        className="text-sm font-semibold text-stone-900 hover:underline"
                      >
                        {business.nameEn}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs text-stone-500">/{business.slug}</p>
                    </div>
                    <BusinessStatusIndicator status={business.status} />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone-600">
                    <span>
                      {primaryOwner
                        ? `${primaryOwner.name} · ${primaryOwner.email}`
                        : 'Owner unassigned'}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-stone-500">
                      {formatCreatedDate(business.createdAt)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
