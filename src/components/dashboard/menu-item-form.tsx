'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CategoryOption {
  id: string;
  nameEn: string;
  nameAm: string | null;
  menuNameEn: string;
  currency: string;
}

interface MenuItemInitialData {
  id: string;
  categoryId: string;
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  price: string;
  imageUrl: string | null;
  isAvailable: boolean;
  ingredientsEn: string | null;
  ingredientsAm: string | null;
  dietaryTags: string[];
  allergens: string[];
  isChefRecommended: boolean;
  specialLabelEn: string | null;
  specialLabelAm: string | null;
  specialPrice: string | null;
  availableFrom: string | null;
  availableUntil: string | null;
  optionGroups: MenuItemOptionGroup[];
}

interface MenuItemOptionGroup {
  nameEn: string;
  nameAm: string | null;
  selection: 'SINGLE' | 'MULTIPLE';
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  options: Array<{
    nameEn: string;
    nameAm: string | null;
    priceDelta: string;
    isAvailable: boolean;
  }>;
}

interface MenuItemFormProps {
  businessId: string;
  categories: CategoryOption[];
  initialData?: MenuItemInitialData;
  mode: 'create' | 'edit';
}

const DIETARY_OPTIONS = [
  ['VEGETARIAN', 'Vegetarian'],
  ['VEGAN', 'Vegan'],
  ['GLUTEN_FREE', 'Gluten-free'],
  ['DAIRY_FREE', 'Dairy-free'],
  ['HALAL', 'Halal'],
  ['SPICY', 'Spicy'],
] as const;

const ALLERGEN_OPTIONS = [
  ['GLUTEN', 'Gluten'],
  ['CRUSTACEANS', 'Crustaceans'],
  ['EGGS', 'Eggs'],
  ['FISH', 'Fish'],
  ['PEANUTS', 'Peanuts'],
  ['SOY', 'Soy'],
  ['MILK', 'Milk'],
  ['TREE_NUTS', 'Tree nuts'],
  ['CELERY', 'Celery'],
  ['MUSTARD', 'Mustard'],
  ['SESAME', 'Sesame'],
  ['SULPHITES', 'Sulphites'],
  ['LUPIN', 'Lupin'],
  ['MOLLUSCS', 'Molluscs'],
] as const;

function toLocalDateTimeValue(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function MenuItemForm({
  businessId,
  categories,
  initialData,
  mode,
}: MenuItemFormProps) {
  const router = useRouter();

  const [formData, setFormData] = useState({
    categoryId: initialData?.categoryId ?? categories[0]?.id ?? '',
    nameEn: initialData?.nameEn ?? '',
    nameAm: initialData?.nameAm ?? '',
    descriptionEn: initialData?.descriptionEn ?? '',
    descriptionAm: initialData?.descriptionAm ?? '',
    price: initialData?.price ?? '',
    imageUrl: initialData?.imageUrl ?? '',
    isAvailable: initialData?.isAvailable ?? true,
    ingredientsEn: initialData?.ingredientsEn ?? '',
    ingredientsAm: initialData?.ingredientsAm ?? '',
    dietaryTags: initialData?.dietaryTags ?? [],
    allergens: initialData?.allergens ?? [],
    isChefRecommended: initialData?.isChefRecommended ?? false,
    specialLabelEn: initialData?.specialLabelEn ?? '',
    specialLabelAm: initialData?.specialLabelAm ?? '',
    specialPrice: initialData?.specialPrice ?? '',
    availableFrom: toLocalDateTimeValue(initialData?.availableFrom),
    availableUntil: toLocalDateTimeValue(initialData?.availableUntil),
    optionGroups: initialData?.optionGroups ?? [],
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedCategory = categories.find((category) => category.id === formData.categoryId);

  function updateOptionGroup(index: number, patch: Partial<MenuItemOptionGroup>) {
    setFormData((current) => ({
      ...current,
      optionGroups: current.optionGroups.map((group, groupIndex) =>
        groupIndex === index ? { ...group, ...patch } : group
      ),
    }));
  }

  function updateOption(
    groupIndex: number,
    optionIndex: number,
    patch: Partial<MenuItemOptionGroup['options'][number]>
  ) {
    setFormData((current) => ({
      ...current,
      optionGroups: current.optionGroups.map((group, index) => (
        index === groupIndex
          ? {
              ...group,
              options: group.options.map((option, currentOptionIndex) =>
                currentOptionIndex === optionIndex ? { ...option, ...patch } : option
              ),
            }
          : group
      )),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading || isUploadingImage) return;

    if (!formData.categoryId) {
      setError('Please select a category for this menu item');
      return;
    }

    setIsLoading(true);
    setError(null);

    const url =
      mode === 'create'
        ? `/api/dashboard/${businessId}/menu/items`
        : `/api/dashboard/${businessId}/menu/items/${initialData?.id}`;

    const method = mode === 'create' ? 'POST' : 'PUT';
    const payload = {
      ...formData,
      availableFrom: formData.availableFrom
        ? new Date(formData.availableFrom).toISOString()
        : null,
      availableUntil: formData.availableUntil
        ? new Date(formData.availableUntil).toISOString()
        : null,
    };

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save menu item');
      }

      router.push(`/dashboard/${businessId}/menu/items`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred while saving item');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleImageUpload(file: File | undefined) {
    if (!file || isUploadingImage || isLoading) return;
    setIsUploadingImage(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('file', file);
      const response = await fetch(`/api/dashboard/${businessId}/menu/images`, {
        method: 'POST',
        body,
      });
      const result = await response.json() as { imageUrl?: string; error?: string };
      if (!response.ok || !result.imageUrl) {
        throw new Error(result.error ?? 'Unable to upload this image.');
      }
      setFormData((current) => ({ ...current, imageUrl: result.imageUrl ?? current.imageUrl }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to upload this image.');
    } finally {
      setIsUploadingImage(false);
    }
  }

  return (
    <Card className="border border-stone-200 bg-white shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-stone-900">
          {mode === 'create' ? 'Create Menu Item' : 'Edit Menu Item'}
        </CardTitle>
        <CardDescription className="text-sm text-stone-600">
          Configure bilingual details, category assignment, pricing, and availability.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Category selection */}
          <div className="space-y-1.5">
            <Label htmlFor="categoryId">Menu Category *</Label>
            <select
              id="categoryId"
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
              required
              disabled={isLoading}
              className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nameEn} {cat.nameAm ? `(${cat.nameAm})` : ''} · {cat.menuNameEn}
                </option>
              ))}
            </select>
          </div>

          {/* Bilingual Names */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nameEn">Item Name (English) *</Label>
              <Input
                id="nameEn"
                value={formData.nameEn}
                onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                required
                disabled={isLoading}
                placeholder="e.g. Doro Wat with Boiled Egg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nameAm">Item Name (Amharic)</Label>
              <Input
                id="nameAm"
                value={formData.nameAm}
                onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                disabled={isLoading}
                placeholder="e.g. የዶሮ ወጥ ከእንቁላል ጋር"
                lang="am"
              />
            </div>
          </div>

          {/* Pricing and Availability */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="price">Price ({selectedCategory?.currency ?? 'ETB'}) *</Label>
              <div className="flex items-center">
                <span className="inline-flex h-9 items-center rounded-l-lg border border-r-0 border-stone-300 bg-stone-100 px-3 text-xs font-semibold text-stone-600">
                  {selectedCategory?.currency ?? 'ETB'}
                </span>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0"
                  max="1000000"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                  disabled={isLoading}
                  placeholder="250.00"
                  className="rounded-l-none font-mono"
                />
              </div>
              <p className="text-[11px] text-stone-500">
                Format in standard decimal notation (e.g. 150 or 150.50).
              </p>
            </div>

            <div className="space-y-3">
              <Label htmlFor="imageUrl">Image (Optional)</Label>
              <Input
                id="menuItemImageFile"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={isLoading || isUploadingImage}
                onChange={(event) => {
                  void handleImageUpload(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <p className="text-xs text-muted-foreground">
                Upload a JPEG, PNG, or WebP under 5 MB, or use an existing image URL. Storage must be configured by the platform operator.
              </p>
              {isUploadingImage && <p role="status" className="text-xs text-muted-foreground">Uploading image…</p>}
              <Input
                id="imageUrl"
                type="url"
                value={formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                disabled={isLoading || isUploadingImage}
                placeholder="https://example.com/dish.jpg"
                aria-label="Image URL"
              />
            </div>
          </div>

          {/* Bilingual Descriptions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="descriptionEn">Description (English)</Label>
              <textarea
                id="descriptionEn"
                value={formData.descriptionEn}
                onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                rows={3}
                disabled={isLoading || isUploadingImage}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                placeholder="Tender chicken simmered in rich berbere sauce..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="descriptionAm">Description (Amharic)</Label>
              <textarea
                id="descriptionAm"
                value={formData.descriptionAm}
                onChange={(e) => setFormData({ ...formData, descriptionAm: e.target.value })}
                rows={3}
                disabled={isLoading || isUploadingImage}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                placeholder="በጥንቃቄ በተዘጋጀ የበርበሬ ኩሌ የተሰራ..."
                lang="am"
              />
            </div>
          </div>

          <section aria-labelledby="menu-item-details-title" className="space-y-4 rounded-xl border border-border p-4">
            <div>
              <h3 id="menu-item-details-title" className="font-semibold text-foreground">Ingredients and dietary details</h3>
              <p className="mt-1 text-xs text-muted-foreground">Keep ingredient and allergen information accurate. Customers may rely on it for safety.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                Ingredients (English)
                <textarea
                  value={formData.ingredientsEn}
                  onChange={(event) => setFormData({ ...formData, ingredientsEn: event.target.value })}
                  maxLength={2000}
                  rows={3}
                  disabled={isLoading}
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Ingredients (Amharic)
                <textarea
                  value={formData.ingredientsAm}
                  onChange={(event) => setFormData({ ...formData, ingredientsAm: event.target.value })}
                  maxLength={2000}
                  rows={3}
                  disabled={isLoading}
                  lang="am"
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
                />
              </label>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Dietary labels</legend>
              <div className="flex flex-wrap gap-3">
                {DIETARY_OPTIONS.map(([value, label]) => (
                  <label key={value} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={formData.dietaryTags.includes(value)}
                      disabled={isLoading}
                      onChange={(event) => setFormData({
                        ...formData,
                        dietaryTags: event.target.checked
                          ? [...formData.dietaryTags, value]
                          : formData.dietaryTags.filter((tag) => tag !== value),
                      })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Allergens present</legend>
              <div className="flex flex-wrap gap-3">
                {ALLERGEN_OPTIONS.map(([value, label]) => (
                  <label key={value} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={formData.allergens.includes(value)}
                      disabled={isLoading}
                      onChange={(event) => setFormData({
                        ...formData,
                        allergens: event.target.checked
                          ? [...formData.allergens, value]
                          : formData.allergens.filter((allergen) => allergen !== value),
                      })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <section aria-labelledby="special-item-title" className="space-y-4 rounded-xl border border-border p-4">
            <h3 id="special-item-title" className="font-semibold text-foreground">Featured item or time-limited special</h3>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={formData.isChefRecommended}
                disabled={isLoading}
                onChange={(event) => setFormData({ ...formData, isChefRecommended: event.target.checked })}
              />
              Chef-recommended
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                Special label (English)
                <Input value={formData.specialLabelEn} onChange={(event) => setFormData({ ...formData, specialLabelEn: event.target.value })} maxLength={120} disabled={isLoading} placeholder="Today's special" />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Special label (Amharic)
                <Input value={formData.specialLabelAm} onChange={(event) => setFormData({ ...formData, specialLabelAm: event.target.value })} maxLength={120} disabled={isLoading} lang="am" />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Special price ({selectedCategory?.currency ?? 'ETB'})
                <Input type="number" min="0" max={formData.price || 1000000} step="0.01" value={formData.specialPrice} onChange={(event) => setFormData({ ...formData, specialPrice: event.target.value })} disabled={isLoading} />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Special starts (your local time)
                <Input type="datetime-local" value={formData.availableFrom} onChange={(event) => setFormData({ ...formData, availableFrom: event.target.value })} disabled={isLoading} />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Special ends (your local time)
                <Input type="datetime-local" value={formData.availableUntil} onChange={(event) => setFormData({ ...formData, availableUntil: event.target.value })} disabled={isLoading} />
              </label>
            </div>
          </section>

          <section aria-labelledby="item-options-title" className="space-y-4 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 id="item-options-title" className="font-semibold text-foreground">Sizes and customizations</h3>
                <p className="mt-1 text-xs text-muted-foreground">For example, coffee size, milk choice, or optional extras. Added prices are in {selectedCategory?.currency ?? 'ETB'}.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isLoading || formData.optionGroups.length >= 10}
                onClick={() => setFormData({
                  ...formData,
                  optionGroups: [...formData.optionGroups, {
                    nameEn: '',
                    nameAm: null,
                    selection: 'SINGLE',
                    isRequired: false,
                    minSelections: 0,
                    maxSelections: 1,
                    options: [
                      { nameEn: '', nameAm: null, priceDelta: '0', isAvailable: true },
                      { nameEn: '', nameAm: null, priceDelta: '0', isAvailable: true },
                    ],
                  }],
                })}
              >
                Add choice group
              </Button>
            </div>
            {formData.optionGroups.map((group, groupIndex) => (
              <fieldset key={`option-group-${groupIndex}`} className="space-y-3 rounded-lg border border-border p-3">
                <legend className="px-1 text-sm font-medium">Choice group {groupIndex + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm font-medium">
                    Group name
                    <Input value={group.nameEn} maxLength={120} disabled={isLoading} onChange={(event) => updateOptionGroup(groupIndex, { nameEn: event.target.value })} placeholder="Size or milk choice" />
                  </label>
                  <label className="space-y-1 text-sm font-medium">
                    Amharic group name
                    <Input value={group.nameAm ?? ''} maxLength={120} disabled={isLoading} lang="am" onChange={(event) => updateOptionGroup(groupIndex, { nameAm: event.target.value || null })} />
                  </label>
                  <label className="space-y-1 text-sm font-medium">
                    Choice rule
                    <select
                      value={group.selection}
                      disabled={isLoading}
                      onChange={(event) => {
                        const selection = event.target.value as MenuItemOptionGroup['selection'];
                        updateOptionGroup(groupIndex, {
                          selection,
                          maxSelections: selection === 'SINGLE' ? 1 : Math.max(2, group.minSelections),
                          minSelections: selection === 'SINGLE' ? Math.min(1, group.minSelections) : group.minSelections,
                        });
                      }}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="SINGLE">Choose one</option>
                      <option value="MULTIPLE">Choose multiple</option>
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={group.isRequired}
                    disabled={isLoading}
                    onChange={(event) => updateOptionGroup(groupIndex, {
                      isRequired: event.target.checked,
                      minSelections: event.target.checked ? Math.max(1, group.minSelections) : group.minSelections,
                    })}
                  />
                  Required choice
                </label>
                <div className="space-y-2">
                  {group.options.map((option, optionIndex) => (
                    <div key={`option-${groupIndex}-${optionIndex}`} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_9rem_auto]">
                      <label className="space-y-1 text-xs font-medium">
                        Option name
                        <Input value={option.nameEn} maxLength={120} disabled={isLoading} onChange={(event) => updateOption(groupIndex, optionIndex, { nameEn: event.target.value })} placeholder="Regular" />
                      </label>
                      <label className="space-y-1 text-xs font-medium">
                        Amharic name
                        <Input value={option.nameAm ?? ''} maxLength={120} disabled={isLoading} lang="am" onChange={(event) => updateOption(groupIndex, optionIndex, { nameAm: event.target.value || null })} />
                      </label>
                      <label className="space-y-1 text-xs font-medium">
                        Extra price
                        <Input type="number" min="0" max="1000000" step="0.01" value={option.priceDelta} disabled={isLoading} onChange={(event) => updateOption(groupIndex, optionIndex, { priceDelta: event.target.value })} />
                      </label>
                      <Button type="button" variant="outline" aria-label="Remove option" disabled={isLoading || group.options.length <= 1} onClick={() => {
                        const options = group.options.filter((_, index) => index !== optionIndex);
                        updateOptionGroup(groupIndex, {
                          options,
                          maxSelections: Math.min(group.maxSelections, options.length),
                        });
                      }}>Remove</Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-3">
                    <Button type="button" variant="outline" disabled={isLoading || group.options.length >= 20} onClick={() => updateOptionGroup(groupIndex, {
                      options: [...group.options, { nameEn: '', nameAm: null, priceDelta: '0', isAvailable: true }],
                    })}>Add option</Button>
                    {group.selection === 'MULTIPLE' && (
                      <label className="flex items-center gap-2 text-sm">
                        Maximum selections
                        <Input type="number" min={1} max={group.options.length} value={group.maxSelections} disabled={isLoading} onChange={(event) => updateOptionGroup(groupIndex, { maxSelections: Number(event.target.value) })} className="w-20" />
                      </label>
                    )}
                    <Button type="button" variant="outline" disabled={isLoading} onClick={() => setFormData({
                      ...formData,
                      optionGroups: formData.optionGroups.filter((_, index) => index !== groupIndex),
                    })}>Remove group</Button>
                  </div>
                </div>
              </fieldset>
            ))}
          </section>

          {/* Availability Checkbox */}
          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isAvailable"
              checked={formData.isAvailable}
              onChange={(e) => setFormData({ ...formData, isAvailable: e.target.checked })}
              disabled={isLoading}
              className="size-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
            />
            <Label htmlFor="isAvailable" className="text-sm font-medium text-stone-800">
              Available for Ordering / Serving
            </Label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
            <Link
              href={`/dashboard/${businessId}/menu/items`}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-stone-300 bg-white px-4 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <ArrowLeft className="size-4 mr-2" />
              <span>Cancel</span>
            </Link>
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
                <>
                  <Save className="size-4 mr-2" />
                  <span>{mode === 'create' ? 'Create Menu Item' : 'Save Changes'}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
