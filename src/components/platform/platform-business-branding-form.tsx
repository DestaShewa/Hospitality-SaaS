'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { PlatformNotice, usePlatformConfirmation } from './platform-feedback';

type BrandFont = 'SANS' | 'SERIF' | 'MONO';

interface PlatformBusinessBrandingFormProps {
  business: {
    id: string;
    businessType: string;
    logoUrl: string | null;
    slogan: string | null;
    brandPrimaryColor: string;
    brandSecondaryColor: string;
    brandAccentColor: string;
    brandFont: BrandFont;
  };
}

export function PlatformBusinessBrandingForm({
  business,
}: PlatformBusinessBrandingFormProps) {
  const router = useRouter();
  const { confirm, dialog } = usePlatformConfirmation();
  const [businessType, setBusinessType] = useState(business.businessType);
  const [logoUrl, setLogoUrl] = useState(business.logoUrl ?? '');
  const [slogan, setSlogan] = useState(business.slogan ?? '');
  const [primaryColor, setPrimaryColor] = useState(business.brandPrimaryColor);
  const [secondaryColor, setSecondaryColor] = useState(business.brandSecondaryColor);
  const [accentColor, setAccentColor] = useState(business.brandAccentColor);
  const [font, setFont] = useState<BrandFont>(business.brandFont);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function saveBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !(await confirm({
        title: 'Save brand changes?',
        description: 'These settings affect the business’s customer-facing menu.',
        confirmLabel: 'Save brand',
      }))
    ) return;
    setPending(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch(
        `/api/platform/businesses/${encodeURIComponent(business.id)}/branding`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessType,
            logoUrl,
            slogan,
            brandPrimaryColor: primaryColor,
            brandSecondaryColor: secondaryColor,
            brandAccentColor: accentColor,
            brandFont: font,
          }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to save brand settings.');
      setMessage('Brand settings saved.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save brand settings.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-6 py-4">
        <h2 className="text-sm font-semibold text-foreground">Brand & content management</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Update the category and customer-facing brand used by this business.
        </p>
      </div>
      <form onSubmit={saveBrand} className="space-y-5 px-6 py-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-foreground">
            Business category
            <input
              required
              minLength={2}
              maxLength={80}
              value={businessType}
              onChange={(event) => setBusinessType(event.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
            />
          </label>
          <label className="text-sm font-medium text-foreground">
            Logo URL
            <input
              type="url"
              maxLength={2048}
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              placeholder="https://example.com/logo.png"
              className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
            />
          </label>
          <label className="text-sm font-medium text-foreground sm:col-span-2">
            Slogan
            <input
              maxLength={140}
              value={slogan}
              onChange={(event) => setSlogan(event.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          {([
            ['Primary color', primaryColor, setPrimaryColor],
            ['Secondary color', secondaryColor, setSecondaryColor],
            ['Accent color', accentColor, setAccentColor],
          ] as const).map(([label, value, setValue]) => (
            <label key={label} className="text-sm font-medium text-foreground">
              {label}
              <input
                type="color"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-border bg-card p-1"
              />
            </label>
          ))}
          <label className="text-sm font-medium text-foreground">
            Typography
            <select
              value={font}
              onChange={(event) => setFont(event.target.value as BrandFont)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border bg-card px-3"
            >
              <option value="SANS">Sans serif</option>
              <option value="SERIF">Serif</option>
              <option value="MONO">Monospace</option>
            </select>
          </label>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending ? 'Saving…' : 'Save brand settings'}
        </button>
        {message && <PlatformNotice kind="success">{message}</PlatformNotice>}
        {error && <PlatformNotice kind="error">{error}</PlatformNotice>}
      </form>
      {dialog}
    </section>
  );
}
