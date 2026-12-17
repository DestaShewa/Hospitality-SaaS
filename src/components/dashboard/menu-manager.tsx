'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { WeeklySchedule } from '@/modules/menu/menu-schemas';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MENU_TYPES = [
  ['GENERAL', 'General'],
  ['BREAKFAST', 'Breakfast'],
  ['LUNCH', 'Lunch'],
  ['DINNER', 'Dinner'],
  ['ROOM_SERVICE', 'Room service'],
  ['BAR', 'Bar'],
  ['MINIBAR', 'Minibar'],
  ['SPECIALS', 'Specials'],
  ['OTHER', 'Other'],
] as const;

interface MenuSummary {
  id: string;
  slug: string;
  nameEn: string;
  nameAm: string | null;
  type: string;
  currency: string;
  isDefault: boolean;
  availability: WeeklySchedule;
}

function emptySchedule(): WeeklySchedule {
  return DAYS.map((_, dayOfWeek) => ({
    dayOfWeek,
    opensAt: '09:00',
    closesAt: '17:00',
    isClosed: false,
  }));
}

function ScheduleFields({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: WeeklySchedule;
  onChange: (schedule: WeeklySchedule) => void;
}) {
  function update(dayOfWeek: number, patch: Partial<WeeklySchedule[number]>) {
    onChange(value.map((entry) => (
      entry.dayOfWeek === dayOfWeek ? { ...entry, ...patch } : entry
    )));
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Menu availability</legend>
      {value.map((entry) => {
        const dayName = DAYS[entry.dayOfWeek] ?? `Day ${entry.dayOfWeek}`;
        return (
          <div
            key={entry.dayOfWeek}
            className="grid items-center gap-2 rounded-lg border border-border p-2 sm:grid-cols-[7rem_1fr_1fr_auto]"
          >
            <span className="text-sm">{dayName}</span>
            <label className="sr-only" htmlFor={`${idPrefix}-${entry.dayOfWeek}-opens`}>
              {dayName} opening time
            </label>
            <Input
              id={`${idPrefix}-${entry.dayOfWeek}-opens`}
              type="time"
              value={entry.opensAt ?? ''}
              disabled={entry.isClosed}
              onChange={(event) => update(entry.dayOfWeek, { opensAt: event.target.value || null })}
              required={!entry.isClosed}
            />
            <label className="sr-only" htmlFor={`${idPrefix}-${entry.dayOfWeek}-closes`}>
              {dayName} closing time
            </label>
            <Input
              id={`${idPrefix}-${entry.dayOfWeek}-closes`}
              type="time"
              value={entry.closesAt ?? ''}
              disabled={entry.isClosed}
              onChange={(event) => update(entry.dayOfWeek, { closesAt: event.target.value || null })}
              required={!entry.isClosed}
            />
            <label className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={entry.isClosed}
                onChange={(event) => update(entry.dayOfWeek, { isClosed: event.target.checked })}
              />
              Closed
            </label>
          </div>
        );
      })}
    </fieldset>
  );
}

function MenuCard({
  businessSlug,
  menu,
  pending,
  onSave,
}: {
  businessSlug: string;
  menu: MenuSummary;
  pending: boolean;
  onSave: (menuId: string, payload: Record<string, unknown>) => Promise<void>;
}) {
  const [scheduleEnabled, setScheduleEnabled] = useState(menu.availability.length > 0);
  const [availability, setAvailability] = useState<WeeklySchedule>(
    menu.availability.length === 7 ? menu.availability : emptySchedule()
  );
  const publicPath = menu.isDefault
    ? `/m/${encodeURIComponent(businessSlug)}`
    : `/m/${encodeURIComponent(businessSlug)}/${encodeURIComponent(menu.slug)}`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{menu.nameEn}{menu.isDefault ? ' · Default menu' : ''}</CardTitle>
            {menu.nameAm && <CardDescription lang="am">{menu.nameAm}</CardDescription>}
            <p className="mt-1 text-xs text-muted-foreground">
              {menu.type.replaceAll('_', ' ')} · {menu.currency}
            </p>
          </div>
          <Link
            href={publicPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline"
          >
            Preview <ExternalLink className="size-3.5" />
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <details>
          <summary className="cursor-pointer text-sm font-medium text-primary underline">
            Edit menu details
          </summary>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void onSave(menu.id, {
                nameEn: form.get('nameEn'),
                nameAm: form.get('nameAm'),
                type: form.get('type'),
                currency: form.get('currency'),
                availability: scheduleEnabled ? availability : [],
              });
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Menu name (English)
                <Input name="nameEn" defaultValue={menu.nameEn} required minLength={2} maxLength={120} />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Menu name (Amharic)
                <Input name="nameAm" defaultValue={menu.nameAm ?? ''} lang="am" maxLength={120} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Menu type
                <select
                  name="type"
                  defaultValue={menu.type}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {MENU_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Currency (ISO 4217)
                <Input name="currency" defaultValue={menu.currency} required pattern="[A-Za-z]{3}" maxLength={3} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(event) => setScheduleEnabled(event.target.checked)}
              />
              Set a menu availability schedule
            </label>
            {scheduleEnabled && (
              <ScheduleFields
                idPrefix={`menu-${menu.id}`}
                value={availability}
                onChange={setAvailability}
              />
            )}
            <Button type="submit" disabled={pending}>Save menu</Button>
          </form>
        </details>
      </CardContent>
    </Card>
  );
}

function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <p
      role={error ? 'alert' : 'status'}
      className={error ? 'text-sm text-destructive' : 'text-sm text-emerald-700'}
    >
      {children}
    </p>
  );
}

export function MenuManager({
  businessId,
  businessSlug,
  menus,
}: {
  businessId: string;
  businessSlug: string;
  menus: MenuSummary[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [availability, setAvailability] = useState<WeeklySchedule>(emptySchedule());

  async function saveMenu(menuId: string, payload: Record<string, unknown>) {
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/menus/${encodeURIComponent(menuId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to save this menu.');
      setNotice('Menu updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this menu.');
    } finally {
      setPending(false);
    }
  }

  async function createMenu(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`/api/dashboard/${encodeURIComponent(businessId)}/menus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nameEn: form.get('nameEn'),
          nameAm: form.get('nameAm'),
          type: form.get('type'),
          currency: form.get('currency'),
          availability: scheduleEnabled ? availability : [],
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to create this menu.');
      event.currentTarget.reset();
      setScheduleEnabled(false);
      setAvailability(emptySchedule());
      setNotice('Menu created.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to create this menu.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      <section aria-labelledby="menus-heading" className="space-y-3">
        <h2 id="menus-heading" className="text-lg font-semibold">Your menus</h2>
        {menus.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {menus.map((menu) => (
              <MenuCard
                key={menu.id}
                businessSlug={businessSlug}
                menu={menu}
                pending={pending}
                onSave={saveMenu}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
            No menus yet. Create a menu to start organizing categories and dishes.
          </p>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Create a menu</CardTitle>
          <CardDescription>
            Add breakfast, lunch, drinks, or another menu for this business. Categories and items stay under the selected menu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={createMenu}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Menu name (English)
                <Input name="nameEn" required minLength={2} maxLength={120} />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Menu name (Amharic)
                <Input name="nameAm" lang="am" maxLength={120} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Menu type
                <select name="type" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  {MENU_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Currency (ISO 4217)
                <Input name="currency" defaultValue="ETB" required pattern="[A-Za-z]{3}" maxLength={3} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(event) => setScheduleEnabled(event.target.checked)}
              />
              Set a menu availability schedule
            </label>
            {scheduleEnabled && (
              <ScheduleFields
                idPrefix="new-menu"
                value={availability}
                onChange={setAvailability}
              />
            )}
            <Button type="submit" disabled={pending}>
              <Plus className="size-4" /> Create menu
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
