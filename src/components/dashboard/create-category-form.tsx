'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { HospitalityType } from '@prisma/client';
import { categoryStarterTemplates } from '@/modules/menu/category-templates';

interface CreateCategoryFormProps {
  businessId: string;
  menuId: string;
  hospitalityType: HospitalityType;
}

export function CreateCategoryForm({
  businessId,
  menuId,
  hospitalityType,
}: CreateCategoryFormProps) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    nameEn: '',
    nameAm: '',
    descriptionEn: '',
    descriptionAm: '',
    isActive: true,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/dashboard/${businessId}/menu/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, menuId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create category');
      }

      router.push(`/dashboard/${businessId}/menu/categories?menuId=${encodeURIComponent(menuId)}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error creating category');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="border border-stone-200 bg-white shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-stone-900">
          Category Information
        </CardTitle>
        <CardDescription className="text-sm text-stone-600">
          Provide bilingual category details and visibility status.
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nameEn">Category Name (English) *</Label>
              <Input
                id="nameEn"
                list="category-starter-suggestions"
                value={formData.nameEn}
                onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                required
                disabled={isLoading}
                placeholder="e.g. Traditional Ethiopian Dishes"
              />
              <datalist id="category-starter-suggestions">
                {categoryStarterTemplates[hospitalityType].map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nameAm">Category Name (Amharic)</Label>
              <Input
                id="nameAm"
                value={formData.nameAm}
                onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                disabled={isLoading}
                placeholder="e.g. የሀገር ባህል ምግቦች"
                lang="am"
              />
            </div>
          </div>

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
                placeholder="Dishes served with freshly baked injera..."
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
                placeholder="ከልዩ ልዩ የእንጀራ አይነቶች ጋር የሚቀርቡ..."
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
              disabled={isLoading}
              className="size-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
            />
            <Label htmlFor="isActive" className="text-sm font-medium text-stone-800">
              Active (visible on digital menu)
            </Label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
            <Link
              href={`/dashboard/${businessId}/menu/categories`}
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
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <Plus className="size-4 mr-2" />
                  <span>Create Category</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
