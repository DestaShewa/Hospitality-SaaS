import type { BusinessStatusValue } from '@/modules/admin/schemas';

const STATUS_META: Record<
  BusinessStatusValue,
  { label: string; dotClass: string; textClass: string }
> = {
  ACTIVE: {
    label: 'Active',
    dotClass: 'bg-emerald-600',
    textClass: 'text-emerald-800 dark:text-emerald-300',
  },
  DRAFT: {
    label: 'Draft',
    dotClass: 'bg-amber-600',
    textClass: 'text-amber-800 dark:text-amber-300',
  },
  SUSPENDED: {
    label: 'Suspended',
    dotClass: 'bg-rose-600',
    textClass: 'text-destructive',
  },
};

export function BusinessStatusIndicator({ status }: { status: BusinessStatusValue }) {
  const meta = STATUS_META[status];

  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium ${meta.textClass}`}>
      <span className={`size-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
