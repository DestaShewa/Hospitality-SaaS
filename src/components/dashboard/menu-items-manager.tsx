'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface CategoryOption {
  id: string;
  nameEn: string;
  nameAm: string | null;
  sortOrder: number;
}

interface SerializedMenuItem {
  id: string;
  businessId: string;
  categoryId: string;
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  price: string;
  currency: string;
  imageUrl: string | null;
  isAvailable: boolean;
  isPublished: boolean;
  sortOrder: number;
  category: {
    id: string;
    nameEn: string;
    nameAm: string | null;
  };
  createdAt: string;
}

interface MenuItemsManagerProps {
  businessId: string;
  categories: CategoryOption[];
  initialItems: SerializedMenuItem[];
  userRole: string;
}

export function MenuItemsManager({
  businessId,
  categories,
  initialItems,
  userRole,
}: MenuItemsManagerProps) {
  const router = useRouter();
  const [items, setItems] = useState<SerializedMenuItem[]>(initialItems);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const isStaff = userRole === 'STAFF';

  // Filter items based on selected category and search query
  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategoryId === 'all' || item.categoryId === selectedCategoryId;
    const matchesSearch =
      searchQuery.trim() === '' ||
      item.nameEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.nameAm && item.nameAm.includes(searchQuery.trim()));
    return matchesCategory && matchesSearch;
  });

  async function handleToggleAvailability(item: SerializedMenuItem) {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    const newStatus = !item.isAvailable;

    try {
      const res = await fetch(
        `/api/dashboard/${businessId}/menu/items/${item.id}/availability`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isAvailable: newStatus }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update availability');
      }

      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isAvailable: newStatus } : i))
      );
      setSuccess(
        `"${item.nameEn}" is now marked as ${newStatus ? 'Available' : 'Unavailable'}.`
      );
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating availability');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleTogglePublished(item: SerializedMenuItem) {
    if (isStaff || isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/items/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update publication status');
      }

      setItems((prev) =>
        prev.map((current) =>
          current.id === item.id
            ? { ...current, isPublished: data.item.isPublished }
            : current
        )
      );
      setSuccess(`"${item.nameEn}" ${item.isPublished ? 'unpublished' : 'published'}.`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating publication status');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleArchive(itemId: string) {
    if (isStaff || isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/items/${itemId}`, {
        method: 'DELETE',
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to archive item');
      }

      setItems((prev) => prev.filter((i) => i.id !== itemId));
      setSuccess('Menu item archived successfully.');
      setArchivingId(null);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error archiving item');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleReorder(
    categoryItems: SerializedMenuItem[],
    index: number,
    direction: 'up' | 'down'
  ) {
    if (isStaff || isLoading) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= categoryItems.length) return;

    const currentItem = categoryItems[index]!;
    const targetItem = categoryItems[targetIndex]!;

    const reorderedList = [...categoryItems];
    reorderedList[index] = targetItem;
    reorderedList[targetIndex] = currentItem;

    const payloadItems = reorderedList.map((item, idx) => ({
      id: item.id,
      sortOrder: idx,
    }));

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/items/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId: currentItem.categoryId,
          items: payloadItems,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reorder items');
      }

      // Update local state with reordered items
      setItems((prev) => {
        const others = prev.filter((i) => i.categoryId !== currentItem.categoryId);
        const updated = reorderedList.map((item, idx) => ({
          ...item,
          sortOrder: idx,
        }));
        return [...others, ...updated].sort((a, b) => a.sortOrder - b.sortOrder);
      });

      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error reordering items');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Notifications */}
      {success && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {isStaff && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Staff Access:</strong> You can toggle item availability in real-time. Creating, editing, reordering, and archiving items is managed by owners and managers.
        </div>
      )}

      {/* When no categories exist */}
      {categories.length === 0 && (
        <Card className="border border-amber-200 bg-amber-50/50 p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <FolderPlus className="size-5" />
              </div>
              <div>
                <h4 className="font-semibold text-stone-900">Categories Required</h4>
                <p className="text-xs text-stone-600">
                  You need to create at least one menu category (e.g. Appetizers, Main Course, Drinks) before adding items.
                </p>
              </div>
            </div>
            {!isStaff && (
              <Link
                href={`/dashboard/${businessId}/menu/categories/new`}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-medium text-white hover:bg-stone-800"
              >
                <Plus className="size-4 mr-1.5" />
                <span>Create Category First</span>
              </Link>
            )}
          </div>
        </Card>
      )}

      {/* Action Bar & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 size-4 text-stone-400" />
            <Input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          {categories.length > 0 && (
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="h-9 rounded-lg border border-input bg-transparent px-3 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All Categories ({items.length})</option>
              {categories.map((c) => {
                const count = items.filter((i) => i.categoryId === c.id).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.nameEn} ({count})
                  </option>
                );
              })}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/${businessId}/menu/categories`}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <UtensilsCrossed className="size-3.5 mr-1.5" />
            <span>Manage Categories</span>
          </Link>

          {!isStaff && categories.length > 0 && (
            <Link
              href={`/dashboard/${businessId}/menu/items/new`}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-medium text-white hover:bg-stone-800"
            >
              <Plus className="size-4 mr-1.5" />
              <span>Add Menu Item</span>
            </Link>
          )}
        </div>
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <Card className="border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-stone-100 text-stone-600">
            <Utensils className="size-6" />
          </div>
          <h4 className="mt-4 text-base font-semibold text-stone-900">
            {searchQuery || selectedCategoryId !== 'all'
              ? 'No matching menu items found'
              : 'No menu items yet'}
          </h4>
          <p className="mt-1 text-sm text-stone-600 max-w-sm mx-auto">
            {categories.length === 0
              ? 'Please create a menu category first to begin adding dishes and beverages.'
              : 'Add dishes and drinks with prices in ETB, bilingual descriptions, and availability.'}
          </p>
          {!isStaff && categories.length > 0 && (
            <div className="mt-6">
              <Link
                href={`/dashboard/${businessId}/menu/items/new`}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-medium text-white hover:bg-stone-800"
              >
                <Plus className="size-4 mr-1.5" />
                <span>Create First Menu Item</span>
              </Link>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            // Find items within this item's category to calculate relative index for reordering
            const categoryItems = items.filter((i) => i.categoryId === item.categoryId);
            const categoryIndex = categoryItems.findIndex((i) => i.id === item.id);

            return (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700 border border-stone-200">
                      {item.category.nameEn}
                    </span>
                    <h4 className="font-semibold text-stone-900">{item.nameEn}</h4>
                    {item.nameAm && (
                      <span className="text-sm text-stone-500 font-normal" lang="am">
                        ({item.nameAm})
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.isAvailable
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.isPublished
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {item.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  {(item.descriptionEn || item.descriptionAm) && (
                    <p className="text-xs text-stone-600 line-clamp-1">
                      {item.descriptionEn} {item.descriptionAm ? `(${item.descriptionAm})` : ''}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="font-mono text-sm font-semibold text-stone-900">
                      {Number(item.price).toFixed(2)} {item.currency}
                    </span>
                    {item.imageUrl && (
                      <span className="text-[10px] text-stone-400">• Has image link</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                  {!isStaff && (
                    <Button
                      type="button"
                      variant={item.isPublished ? 'outline' : 'default'}
                      size="sm"
                      onClick={() => handleTogglePublished(item)}
                      disabled={isLoading}
                      className="h-8 text-xs"
                      aria-label={`${item.isPublished ? 'Unpublish' : 'Publish'} ${item.nameEn}`}
                    >
                      {item.isPublished ? 'Unpublish' : 'Publish'}
                    </Button>
                  )}

                  {/* Availability Toggle: Allowed for Owner, Manager, and Staff */}
                  <Button
                    type="button"
                    variant={item.isAvailable ? 'outline' : 'default'}
                    size="sm"
                    onClick={() => handleToggleAvailability(item)}
                    disabled={isLoading}
                    className={`h-8 text-xs ${
                      item.isAvailable
                        ? 'border-stone-300 text-stone-700 hover:bg-stone-50'
                        : 'bg-emerald-700 text-white hover:bg-emerald-800'
                    }`}
                  >
                    {item.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                  </Button>

                  {/* Move Up / Down within Category: Owner & Manager only */}
                  {!isStaff && (
                    <div className="flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleReorder(categoryItems, categoryIndex, 'up')}
                        disabled={categoryIndex === 0 || isLoading}
                        title="Move Up within Category"
                        className="size-7 hover:bg-stone-200"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleReorder(categoryItems, categoryIndex, 'down')}
                        disabled={categoryIndex === categoryItems.length - 1 || isLoading}
                        title="Move Down within Category"
                        className="size-7 hover:bg-stone-200"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                    </div>
                  )}

                  {/* Edit: Owner & Manager only */}
                  {!isStaff && (
                    <Link
                      href={`/dashboard/${businessId}/menu/items/${item.id}/edit`}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <Pencil className="size-3.5 mr-1" />
                      <span>Edit</span>
                    </Link>
                  )}

                  {/* Archive: Owner & Manager only */}
                  {!isStaff && (
                    <>
                      {archivingId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => handleArchive(item.id)}
                            disabled={isLoading}
                            className="h-8 text-xs"
                          >
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setArchivingId(null)}
                            disabled={isLoading}
                            className="h-8 text-xs border-stone-300"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setArchivingId(item.id)}
                          disabled={isLoading}
                          title="Archive Item"
                          className="h-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
