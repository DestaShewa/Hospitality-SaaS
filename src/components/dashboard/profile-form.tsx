'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BusinessData {
  id: string;
  slug: string;
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  website: string | null;
  addressEn: string | null;
  addressAm: string | null;
  city: string | null;
  country: string | null;
  openingHoursText: string | null;
  defaultLocale: 'EN' | 'AM';
  status: string;
}

interface ProfileFormProps {
  business: BusinessData;
  userRole: string;
}

export function ProfileForm({ business, userRole }: ProfileFormProps) {
  const router = useRouter();

  const [formData, setFormData] = useState({
    nameEn: business.nameEn ?? '',
    nameAm: business.nameAm ?? '',
    slug: business.slug ?? '',
    descriptionEn: business.descriptionEn ?? '',
    descriptionAm: business.descriptionAm ?? '',
    phone: business.phone ?? '',
    email: business.email ?? '',
    whatsapp: business.whatsapp ?? '',
    website: business.website ?? '',
    addressEn: business.addressEn ?? '',
    addressAm: business.addressAm ?? '',
    city: business.city ?? '',
    country: business.country ?? '',
    openingHoursText: business.openingHoursText ?? '',
    defaultLocale: business.defaultLocale ?? 'EN',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isStaff = userRole === 'STAFF';
  const isManager = userRole === 'MANAGER';

  function handleChange(field: keyof typeof formData, value: string) {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (successMessage) setSuccessMessage(null);
    if (errorMessage) setErrorMessage(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting || isStaff) return;

    setIsSubmitting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/dashboard/${business.id}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update profile');
      }

      setSuccessMessage('Business profile and settings updated successfully.');
      router.refresh();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isStaff && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Read-Only Access:</strong> Staff members can view workspace profile settings but cannot modify them.
        </div>
      )}

      {/* Basic Information */}
      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-stone-900">Basic Information</CardTitle>
          <CardDescription className="text-sm text-stone-600">
            Core restaurant or café identity and public menu address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nameEn">Business Name (English) *</Label>
              <Input
                id="nameEn"
                value={formData.nameEn}
                onChange={(e) => handleChange('nameEn', e.target.value)}
                required
                disabled={isStaff || isSubmitting}
                placeholder="e.g. Addis Bistro & Cafe"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nameAm">Business Name (Amharic)</Label>
              <Input
                id="nameAm"
                value={formData.nameAm}
                onChange={(e) => handleChange('nameAm', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="e.g. አዲስ ቢስትሮ እና ካፌ"
                lang="am"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="slug">Public Menu URL Slug *</Label>
              {isManager && (
                <span className="text-[11px] text-amber-700 font-medium">
                  Owners only can change slugs
                </span>
              )}
            </div>
            <div className="flex items-center">
              <span className="inline-flex h-9 items-center rounded-l-lg border border-r-0 border-stone-300 bg-stone-100 px-3 text-xs text-stone-600">
                /m/
              </span>
              <Input
                id="slug"
                value={formData.slug}
                onChange={(e) => handleChange('slug', e.target.value)}
                required
                disabled={isStaff || isManager || isSubmitting}
                placeholder="addis-bistro"
                className="rounded-l-none font-mono"
              />
            </div>
            <p className="text-xs text-stone-500">
              Used for QR codes and public menu links. Changing this will redirect previous QR codes via historical continuity.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="descriptionEn">Description (English)</Label>
              <textarea
                id="descriptionEn"
                value={formData.descriptionEn}
                onChange={(e) => handleChange('descriptionEn', e.target.value)}
                rows={3}
                disabled={isStaff || isSubmitting}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                placeholder="Authentic Ethiopian and continental cuisine..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="descriptionAm">Description (Amharic)</Label>
              <textarea
                id="descriptionAm"
                value={formData.descriptionAm}
                onChange={(e) => handleChange('descriptionAm', e.target.value)}
                rows={3}
                disabled={isStaff || isSubmitting}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                placeholder="ትክክለኛ የኢትዮጵያ እና አለም አቀፍ ምግቦች..."
                lang="am"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contact & Location Information */}
      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-stone-900">
            Contact &amp; Location Information
          </CardTitle>
          <CardDescription className="text-sm text-stone-600">
            Customer communication channels and physical address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="+251 11 123 4567"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="whatsapp">WhatsApp Number</Label>
              <Input
                id="whatsapp"
                value={formData.whatsapp}
                onChange={(e) => handleChange('whatsapp', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="+251 91 234 5678"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Contact Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="contact@bistro.et"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="website">Website URL</Label>
            <Input
              id="website"
              type="url"
              value={formData.website}
              onChange={(e) => handleChange('website', e.target.value)}
              disabled={isStaff || isSubmitting}
              placeholder="https://bistro.et"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="addressEn">Address (English)</Label>
              <Input
                id="addressEn"
                value={formData.addressEn}
                onChange={(e) => handleChange('addressEn', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="Bole Road, near Friendship Building"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addressAm">Address (Amharic)</Label>
              <Input
                id="addressAm"
                value={formData.addressAm}
                onChange={(e) => handleChange('addressAm', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="ቦሌ መንገድ፣ ከፍሬንድሺፕ ማዕከል አጠገብ"
                lang="am"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) => handleChange('city', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="Addis Ababa"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={formData.country}
                onChange={(e) => handleChange('country', e.target.value)}
                disabled={isStaff || isSubmitting}
                placeholder="Ethiopia"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="openingHoursText">Opening Hours</Label>
            <Input
              id="openingHoursText"
              value={formData.openingHoursText}
              onChange={(e) => handleChange('openingHoursText', e.target.value)}
              disabled={isStaff || isSubmitting}
              placeholder="Mon-Sun: 8:00 AM - 10:00 PM"
            />
          </div>
        </CardContent>
      </Card>

      {/* Workspace Preferences */}
      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-stone-900">Workspace Preferences</CardTitle>
          <CardDescription className="text-sm text-stone-600">
            Default language and locale settings for your digital menu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="defaultLocale">Default Public Menu Language</Label>
            <select
              id="defaultLocale"
              value={formData.defaultLocale}
              onChange={(e) => handleChange('defaultLocale', e.target.value as 'EN' | 'AM')}
              disabled={isStaff || isSubmitting}
              className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              <option value="EN">English (EN)</option>
              <option value="AM">Amharic (አማርኛ)</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {!isStaff && (
        <div className="flex justify-end gap-4">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-stone-900 text-white hover:bg-stone-800"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                <span>Saving changes...</span>
              </>
            ) : (
              <>
                <Save className="size-4 mr-2" />
                <span>Save Profile Settings</span>
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
