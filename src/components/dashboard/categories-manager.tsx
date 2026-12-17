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
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Category {
  id: string;
  businessId: string;
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  sortOrder: number;
  isActive: boolean;
  isPublished: boolean;
  isVisible: boolean;
  archivedAt: string | null;
  createdAt: string;
}

interface CategoriesManagerProps {
  businessId: string;
  hospitalityType: 'RESTAURANT' | 'HOTEL' | 'RESORT' | 'CAFE' | 'OTHER';
  menus: Array<{ id: string; nameEn: string }>;
  selectedMenuId: string;
  initialCategories: Category[];
}

export function CategoriesManager({
  businessId,
  hospitalityType,
  menus,
  selectedMenuId,
  initialCategories,
}: CategoriesManagerProps) {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>(initialCategories);

  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  // Form states for create/edit
  const [formData, setFormData] = useState({
    nameEn: '',
    nameAm: '',
    descriptionEn: '',
    descriptionAm: '',
    isActive: true,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedMenu = menus.find((menu) => menu.id === selectedMenuId);

  function resetForm() {
    setFormData({
      nameEn: '',
      nameAm: '',
      descriptionEn: '',
      descriptionAm: '',
      isActive: true,
    });
    setIsCreating(false);
    setEditingId(null);
    setError(null);
  }

  function startEditing(cat: Category) {
    setEditingId(cat.id);
    setIsCreating(false);
    setFormData({
      nameEn: cat.nameEn ?? '',
      nameAm: cat.nameAm ?? '',
      descriptionEn: cat.descriptionEn ?? '',
      descriptionAm: cat.descriptionAm ?? '',
      isActive: cat.isActive,
    });
    setError(null);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, menuId: selectedMenuId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create category');
      }

      setCategories((prev) => [...prev, data.category]);
      setSuccess(`Category "${data.category.nameEn}" created successfully.`);
      resetForm();
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error creating category');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUpdate(e: React.FormEvent, categoryId: string) {
    e.preventDefault();
    if (isLoading || !editingId) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories/${categoryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update category');
      }

      setCategories((prev) => prev.map((c) => (c.id === categoryId ? data.category : c)));
      setSuccess(`Category "${data.category.nameEn}" updated successfully.`);
      resetForm();
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating category');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleToggleStatus(cat: Category) {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories/${cat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');

      setCategories((prev) => prev.map((c) => (c.id === cat.id ? data.category : c)));
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating status');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleTogglePublished(cat: Category) {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories/${cat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !cat.isPublished }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update publication status');

      setCategories((prev) => prev.map((c) => (c.id === cat.id ? data.category : c)));
      setSuccess(
        `Category "${cat.nameEn}" ${cat.isPublished ? 'unpublished' : 'published'}.`
      );
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating publication status');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleArchive(categoryId: string) {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories/${categoryId}`, {
        method: 'DELETE',
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to archive category');

      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setSuccess('Category archived successfully.');
      setArchivingId(null);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error archiving category');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleReorder(index: number, direction: 'up' | 'down') {
    if (isLoading) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const newCategories = [...categories];
    const temp = newCategories[index]!;
    newCategories[index] = newCategories[targetIndex]!;
    newCategories[targetIndex] = temp;

    const items = newCategories.map((c, idx) => ({ id: c.id, sortOrder: idx }));

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menuId: selectedMenuId, items }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reorder categories');

      setCategories(data.categories);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error reordering categories');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleApplyStarterCategories() {
    if (isLoading || !selectedMenuId || categories.length > 0) return;
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(
        `/api/dashboard/${businessId}/menus/${selectedMenuId}/template`,
        { method: 'POST' }
      );
      const result = await response.json() as { categories?: Category[]; error?: string };
      if (!response.ok || !result.categories) {
        throw new Error(result.error ?? 'Unable to apply category starters.');
      }
      setCategories(result.categories);
      setSuccess('Hospitality starter categories added. Review and publish the sections you want guests to see.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to apply category starters.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {menus.length > 0 && (
        <label className="block max-w-xl space-y-1.5 text-sm font-medium">
          Menu and outlet
          <select
            value={selectedMenuId}
            onChange={(event) => {
              const nextMenuId = event.target.value;
              router.push(
                `/dashboard/${businessId}/menu/categories?menuId=${encodeURIComponent(nextMenuId)}`
              );
            }}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {menus.map((menu) => (
              <option key={menu.id} value={menu.id}>
                {menu.nameEn}
              </option>
            ))}
          </select>
        </label>
      )}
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

      {/* Header action */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-stone-900">
            Active Menu Categories{selectedMenu ? ` · ${selectedMenu.nameEn}` : ''}
          </h3>
          <p className="text-sm text-stone-600">
            Organize your menu sections in English and Amharic. Publish active categories and their
            items to show them on the customer menu.
          </p>
        </div>
        {!isCreating && !editingId && (
          <div className="flex items-center gap-2">
            {categories.length === 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleApplyStarterCategories()}
                disabled={isLoading || !selectedMenuId}
              >
                Add {hospitalityType.toLowerCase()} starter categories
              </Button>
            )}
            <Link
              href={`/dashboard/${businessId}/menu/categories/new?menuId=${encodeURIComponent(selectedMenuId)}`}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Plus className="size-3.5 mr-1" />
              <span>New Category Page</span>
            </Link>
            <Button
              onClick={() => {
                setIsCreating(true);
                resetForm();
                setIsCreating(true);
              }}
              className="bg-stone-900 text-white hover:bg-stone-800"
            >
              <Plus className="size-4 mr-2" />
              <span>Add Category</span>
            </Button>
          </div>
        )}
      </div>

      {/* Create / Edit Form Card */}
      {(isCreating || editingId) && (
        <Card className="border border-stone-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-stone-900">
              {isCreating ? 'Create New Category' : 'Edit Category'}
            </CardTitle>
            <CardDescription className="text-xs text-stone-600">
              Provide bilingual category titles and optional descriptions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={isCreating ? handleCreate : (e) => handleUpdate(e, editingId!)}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="nameEn">Category Name (English) *</Label>
                  <Input
                    id="nameEn"
                    value={formData.nameEn}
                    onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                    required
                    placeholder="e.g. Hot Beverages"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nameAm">Category Name (Amharic)</Label>
                  <Input
                    id="nameAm"
                    value={formData.nameAm}
                    onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                    placeholder="e.g. ትኩስ መጠጦች"
                    lang="am"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="descriptionEn">Description (English)</Label>
                  <Input
                    id="descriptionEn"
                    value={formData.descriptionEn}
                    onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                    placeholder="Freshly brewed coffee and tea..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="descriptionAm">Description (Amharic)</Label>
                  <Input
                    id="descriptionAm"
                    value={formData.descriptionAm}
                    onChange={(e) => setFormData({ ...formData, descriptionAm: e.target.value })}
                    placeholder="በአዲስ መልክ የተዘጋጀ ቡና እና ሻይ..."
                    lang="am"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="size-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                />
                <Label htmlFor="isActive" className="text-sm font-medium text-stone-800">
                  Active (visible on digital menu)
                </Label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={isLoading}
                  className="border-stone-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="bg-stone-900 text-white hover:bg-stone-800"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin mr-2" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{isCreating ? 'Create Category' : 'Save Changes'}</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Categories List */}
      {categories.length === 0 ? (
        <Card className="border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-stone-100 text-stone-600">
            <FolderPlus className="size-6" />
          </div>
          <h4 className="mt-4 text-base font-semibold text-stone-900">No menu categories yet</h4>
          <p className="mt-1 text-sm text-stone-600 max-w-sm mx-auto">
            Create your first category (e.g. Appetizers, Main Course, Beverages) to organize your dishes.
          </p>
          {!isCreating && (
            <div className="mt-6">
              <Button
                onClick={() => {
                  resetForm();
                  setIsCreating(true);
                }}
                className="bg-stone-900 text-white hover:bg-stone-800"
              >
                <Plus className="size-4 mr-2" />
                <span>Create First Category</span>
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {categories.map((cat, index) => (
            <div
              key={cat.id}
              className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs text-stone-400">#{index + 1}</span>
                  <h4 className="font-semibold text-stone-900">{cat.nameEn}</h4>
                  {cat.nameAm && (
                    <span className="text-sm text-stone-500 font-normal" lang="am">
                      ({cat.nameAm})
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      cat.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-stone-100 text-stone-600 border border-stone-200'
                    }`}
                  >
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      cat.isPublished
                        ? 'bg-sky-50 text-sky-700 border border-sky-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {cat.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                {(cat.descriptionEn || cat.descriptionAm) && (
                  <p className="text-xs text-stone-600 pl-6">
                    {cat.descriptionEn} {cat.descriptionAm ? `(${cat.descriptionAm})` : ''}
                  </p>
                )}
              </div>

              {(
                <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                  <div className="flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleReorder(index, 'up')}
                      disabled={index === 0 || isLoading}
                      title="Move Up"
                      className="size-7 hover:bg-stone-200"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleReorder(index, 'down')}
                      disabled={index === categories.length - 1 || isLoading}
                      title="Move Down"
                      className="size-7 hover:bg-stone-200"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleToggleStatus(cat)}
                    disabled={isLoading}
                    className="h-8 border-stone-300 text-xs"
                  >
                    {cat.isActive ? 'Deactivate' : 'Activate'}
                  </Button>

                  <Button
                    type="button"
                    variant={cat.isPublished ? 'outline' : 'default'}
                    size="sm"
                    onClick={() => handleTogglePublished(cat)}
                    disabled={isLoading}
                    className="h-8 text-xs"
                    aria-label={`${cat.isPublished ? 'Unpublish' : 'Publish'} ${cat.nameEn}`}
                  >
                    {cat.isPublished ? 'Unpublish' : 'Publish'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => startEditing(cat)}
                    disabled={isLoading}
                    className="h-8 border-stone-300 text-xs"
                  >
                    <Pencil className="size-3.5 mr-1" />
                    <span>Edit</span>
                  </Button>

                  {archivingId === cat.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => handleArchive(cat.id)}
                        disabled={isLoading}
                        className="h-8 text-xs"
                      >
                        Confirm Archive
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
                      onClick={() => setArchivingId(cat.id)}
                      disabled={isLoading}
                      title="Archive Category"
                      className="h-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs"
                    >
                      <Trash2 className="size-3.5 mr-1" />
                      <span>Archive</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
