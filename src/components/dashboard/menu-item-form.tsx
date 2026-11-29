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
}

interface MenuItemFormProps {
  businessId: string;
  categories: CategoryOption[];
  initialData?: MenuItemInitialData;
  mode: 'create' | 'edit';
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
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;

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

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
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
                  {cat.nameEn} {cat.nameAm ? `(${cat.nameAm})` : ''}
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
              <Label htmlFor="price">Price (ETB) *</Label>
              <div className="flex items-center">
                <span className="inline-flex h-9 items-center rounded-l-lg border border-r-0 border-stone-300 bg-stone-100 px-3 text-xs font-semibold text-stone-600">
                  ETB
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

            <div className="space-y-1.5">
              <Label htmlFor="imageUrl">Image URL (Optional)</Label>
              <Input
                id="imageUrl"
                type="url"
                value={formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                disabled={isLoading}
                placeholder="https://example.com/dish.jpg"
              />
              <p className="text-[11px] text-stone-500">
                Optional external image link. Cloud image uploads will be enabled in future slices.
              </p>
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
                disabled={isLoading}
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
                disabled={isLoading}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                placeholder="በጥንቃቄ በተዘጋጀ የበርበሬ ኩሌ የተሰራ..."
                lang="am"
              />
            </div>
          </div>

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
