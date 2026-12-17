'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createBusinessWithOwnerSchema,
  normalizeSlug,
  ownerEmailSchema,
  ownerPasswordSchema,
  slugifyBusinessName,
  type HospitalityTypeValue,
  type LocaleValue,
} from '@/modules/admin/schemas';
import { PlatformNotice } from './platform-feedback';

const ONBOARDING_STEPS = [
  'Business details',
  'Branding',
  'Owner account',
  'Review',
] as const;

interface LookupState {
  status: 'idle' | 'checking' | 'found' | 'not-found' | 'error';
  checkedEmail: string;
  owner: {
    id: string;
    name: string;
    email: string;
  } | null;
}

type FieldErrors = Partial<
  Record<
    | 'nameEn'
    | 'nameAm'
    | 'businessType'
    | 'hospitalityType'
    | 'slug'
    | 'descriptionEn'
    | 'phone'
    | 'addressEn'
    | 'logoUrl'
    | 'slogan'
    | 'brandPrimaryColor'
    | 'brandSecondaryColor'
    | 'brandAccentColor'
    | 'brandFont'
    | 'defaultLocale'
    | 'status'
    | 'ownerEmail'
    | 'ownerName'
    | 'ownerPassword',
    string
  >
>;

export function CreateBusinessForm() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);

  const [nameEn, setNameEn] = useState('');
  const [nameAm, setNameAm] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [hospitalityType, setHospitalityType] = useState<HospitalityTypeValue>('RESTAURANT');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [descriptionEn, setDescriptionEn] = useState('');
  const [phone, setPhone] = useState('');
  const [addressEn, setAddressEn] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [slogan, setSlogan] = useState('');
  const [brandPrimaryColor, setBrandPrimaryColor] = useState('#183D32');
  const [brandSecondaryColor, setBrandSecondaryColor] = useState('#F7F5EF');
  const [brandAccentColor, setBrandAccentColor] = useState('#FDE68A');
  const [brandFont, setBrandFont] = useState<'SANS' | 'SERIF' | 'MONO'>('SANS');
  const [defaultLocale, setDefaultLocale] = useState<LocaleValue>('EN');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE'>('DRAFT');

  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [lookupState, setLookupState] = useState<LookupState>({
    status: 'idle',
    checkedEmail: '',
    owner: null,
  });

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedPreviewSlug = normalizeSlug(slug);
  const matchedExistingOwner =
    lookupState.status === 'found' &&
    lookupState.owner &&
    lookupState.checkedEmail === ownerEmail.trim().toLowerCase()
      ? lookupState.owner
      : null;

  function clearFieldError(field: keyof FieldErrors) {
    if (fieldErrors[field] || formError) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      setFormError(null);
    }
  }

  function getCandidatePayload() {
    return {
      nameEn,
      nameAm,
      businessType,
      hospitalityType,
      slug,
      descriptionEn,
      phone,
      addressEn,
      logoUrl,
      slogan,
      brandPrimaryColor,
      brandSecondaryColor,
      brandAccentColor,
      brandFont,
      defaultLocale,
      status,
      ownerEmail,
      ownerName: matchedExistingOwner ? matchedExistingOwner.name : ownerName,
      ownerPassword: matchedExistingOwner ? undefined : ownerPassword,
    };
  }

  function advanceStep() {
    const stepFields: ReadonlyArray<ReadonlyArray<keyof FieldErrors>> = [
      [
        'nameEn',
        'nameAm',
        'businessType',
        'hospitalityType',
        'slug',
        'descriptionEn',
        'phone',
        'addressEn',
        'defaultLocale',
        'status',
      ],
      [
        'logoUrl',
        'slogan',
        'brandPrimaryColor',
        'brandSecondaryColor',
        'brandAccentColor',
        'brandFont',
      ],
      ['ownerEmail', 'ownerName', 'ownerPassword'],
    ];
    const allowedFields = new Set(stepFields[currentStep]);
    const parsed = createBusinessWithOwnerSchema.safeParse(getCandidatePayload());
    const nextErrors: FieldErrors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          typeof key === 'string' &&
          allowedFields.has(key as keyof FieldErrors) &&
          !nextErrors[key as keyof FieldErrors]
        ) {
          nextErrors[key as keyof FieldErrors] = issue.message;
        }
      }
    }

    if (currentStep === 2 && !matchedExistingOwner) {
      if (ownerName.trim().length < 2) {
        nextErrors.ownerName = 'Owner full name is required (at least 2 characters)';
      }
      const passwordCheck = ownerPasswordSchema.safeParse(ownerPassword);
      if (!passwordCheck.success) {
        nextErrors.ownerPassword =
          passwordCheck.error.issues[0]?.message ??
          'Initial password is required for a new owner account';
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setFormError(null);
    setCurrentStep((step) => Math.min(step + 1, ONBOARDING_STEPS.length - 1));
  }

  async function handleOwnerEmailCheck(emailCandidate = ownerEmail) {
    const emailParsed = ownerEmailSchema.safeParse(emailCandidate);
    if (!emailParsed.success) {
      setFieldErrors((prev) => ({
        ...prev,
        ownerEmail: emailParsed.error.issues[0]?.message ?? 'Please enter a valid owner email address',
      }));
      return;
    }

    const normalizedEmail = emailParsed.data;
    setLookupState({ status: 'checking', checkedEmail: normalizedEmail, owner: null });

    try {
      const response = await fetch(
        `/api/platform/owners/lookup?email=${encodeURIComponent(normalizedEmail)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }
      );

      if (!response.ok) {
        setLookupState({ status: 'error', checkedEmail: normalizedEmail, owner: null });
        return;
      }

      const payload = (await response.json()) as {
        exists: boolean;
        owner: { id: string; name: string; email: string } | null;
      };

      if (payload.exists && payload.owner) {
        setLookupState({
          status: 'found',
          checkedEmail: normalizedEmail,
          owner: payload.owner,
        });
        setFieldErrors((prev) => ({
          ...prev,
          ownerName: undefined,
          ownerPassword: undefined,
        }));
      } else {
        setLookupState({
          status: 'not-found',
          checkedEmail: normalizedEmail,
          owner: null,
        });
      }
    } catch {
      setLookupState({ status: 'error', checkedEmail: normalizedEmail, owner: null });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (currentStep < ONBOARDING_STEPS.length - 1) {
      advanceStep();
      return;
    }

    setFieldErrors({});
    setFormError(null);

    const candidatePayload = getCandidatePayload();

    const parsed = createBusinessWithOwnerSchema.safeParse(candidatePayload);
    const nextErrors: FieldErrors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string' && !nextErrors[key as keyof FieldErrors]) {
          nextErrors[key as keyof FieldErrors] = issue.message;
        }
      }
    }

    if (!matchedExistingOwner) {
      if (ownerName.trim().length < 2 && !nextErrors.ownerName) {
        nextErrors.ownerName = 'Owner full name is required (at least 2 characters)';
      }

      const passwordCheck = ownerPasswordSchema.safeParse(ownerPassword);
      if (!passwordCheck.success && !nextErrors.ownerPassword) {
        nextErrors.ownerPassword =
          passwordCheck.error.issues[0]?.message ??
          'Initial password is required for a new owner account';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstInvalidField = Object.keys(nextErrors)[0] as keyof FieldErrors | undefined;
      if (firstInvalidField) {
        const businessFields: ReadonlyArray<keyof FieldErrors> = [
          'nameEn',
          'nameAm',
          'businessType',
          'hospitalityType',
          'slug',
          'descriptionEn',
          'phone',
          'addressEn',
          'defaultLocale',
          'status',
        ];
        const brandingFields: ReadonlyArray<keyof FieldErrors> = [
          'logoUrl',
          'slogan',
          'brandPrimaryColor',
          'brandSecondaryColor',
          'brandAccentColor',
          'brandFont',
        ];
        setCurrentStep(
          businessFields.includes(firstInvalidField)
            ? 0
            : brandingFields.includes(firstInvalidField)
              ? 1
              : 2
        );
      }
      return;
    }

    setIsSubmitting(true);

    try {
      let submittedPayload = candidatePayload;
      if (logoFile) {
        const uploadData = new FormData();
        uploadData.set('file', logoFile);
        const uploadResponse = await fetch('/api/platform/businesses/logo', {
          method: 'POST',
          body: uploadData,
        });
        const uploadResult = (await uploadResponse.json().catch(() => ({}))) as {
          error?: string;
          logoUrl?: string;
        };
        if (!uploadResponse.ok || !uploadResult.logoUrl) {
          throw new Error(uploadResult.error ?? 'Unable to upload business logo.');
        }
        submittedPayload = { ...candidatePayload, logoUrl: uploadResult.logoUrl };
      }

      const response = await fetch('/api/platform/businesses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(submittedPayload),
      });

      const responseBody = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
        business?: { id: string };
      };

      if (!response.ok) {
        if (responseBody.fieldErrors) {
          setFieldErrors(responseBody.fieldErrors);
          const firstInvalidField = Object.keys(responseBody.fieldErrors)[0] as
            | keyof FieldErrors
            | undefined;
          if (firstInvalidField) {
            setCurrentStep(
              ['nameEn', 'nameAm', 'businessType', 'hospitalityType', 'slug', 'descriptionEn', 'phone', 'addressEn', 'defaultLocale', 'status']
                .includes(firstInvalidField)
                ? 0
                : ['logoUrl', 'slogan', 'brandPrimaryColor', 'brandSecondaryColor', 'brandAccentColor', 'brandFont']
                    .includes(firstInvalidField)
                  ? 1
                  : 2
            );
          }
        }
        setFormError(
          responseBody.error ?? 'Unable to create business right now. Please review your input.'
        );
        return;
      }

      const createdId = responseBody.business?.id;
      if (createdId) {
        router.push(`/platform/businesses/${createdId}?created=1`);
      } else {
        router.push('/platform');
      }
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Network error while onboarding business. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-border bg-card"
    >
      <div className="border-b border-border px-6 py-5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Onboard New Business
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a tenant business workspace and assign or provision its primary owner account.
        </p>
      </div>

      <div className="space-y-8 px-6 py-6">
        {formError ? (
          <PlatformNotice kind="error">{formError}</PlatformNotice>
        ) : null}

        <div aria-live="polite">
          <p className="text-sm font-medium text-foreground">
            Step {currentStep + 1} of {ONBOARDING_STEPS.length}: {ONBOARDING_STEPS[currentStep]}
          </p>
          <ol
            aria-label="Business onboarding progress"
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {ONBOARDING_STEPS.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentStep ? 'step' : undefined}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  index === currentStep
                    ? 'border-primary bg-primary/10 text-foreground'
                    : index < currentStep
                      ? 'border-border bg-muted text-foreground'
                      : 'border-border bg-background text-muted-foreground'
                }`}
              >
                <span className="mr-1.5 tabular-nums">{index + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        {currentStep === 0 ? (
        <fieldset disabled={isSubmitting} className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Business Information
          </legend>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nameEn" className="text-foreground">
                Business Name (English) *
              </Label>
              <Input
                id="nameEn"
                name="nameEn"
                type="text"
                required
                value={nameEn}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setNameEn(nextName);
                  if (!slugEditedManually) {
                    setSlug(slugifyBusinessName(nextName));
                    clearFieldError('slug');
                  }
                  clearFieldError('nameEn');
                }}
                aria-invalid={Boolean(fieldErrors.nameEn)}
                aria-describedby={fieldErrors.nameEn ? 'nameEn-error' : undefined}
                placeholder="e.g. Tomoca Roastery Bole"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.nameEn ? (
                <p id="nameEn-error" className="text-xs text-destructive">
                  {fieldErrors.nameEn}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nameAm" className="text-foreground">
                Business Name (Amharic, optional)
              </Label>
              <Input
                id="nameAm"
                name="nameAm"
                type="text"
                lang="am"
                value={nameAm}
                onChange={(event) => {
                  setNameAm(event.target.value);
                  clearFieldError('nameAm');
                }}
                aria-invalid={Boolean(fieldErrors.nameAm)}
                aria-describedby={fieldErrors.nameAm ? 'nameAm-error' : undefined}
                placeholder="ለምሳሌ ቶሞካ ቡና"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.nameAm ? (
                <p id="nameAm-error" className="text-xs text-destructive">
                  {fieldErrors.nameAm}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="hospitalityType" className="text-foreground">
                Hospitality Type *
              </Label>
              <select
                id="hospitalityType"
                name="hospitalityType"
                value={hospitalityType}
                onChange={(event) => {
                  setHospitalityType(event.target.value as HospitalityTypeValue);
                  clearFieldError('hospitalityType');
                }}
                aria-invalid={Boolean(fieldErrors.hospitalityType)}
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground"
              >
                <option value="RESTAURANT">Restaurant</option>
                <option value="HOTEL">Hotel</option>
                <option value="RESORT">Resort</option>
                <option value="CAFE">Café</option>
                <option value="OTHER">Other hospitality business</option>
              </select>
              {fieldErrors.hospitalityType && (
                <p className="text-xs text-destructive">{fieldErrors.hospitalityType}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="businessType" className="text-foreground">
                Business Category / Specialty *
              </Label>
              <Input
                id="businessType"
                name="businessType"
                required
                maxLength={80}
                value={businessType}
                onChange={(event) => {
                  setBusinessType(event.target.value);
                  clearFieldError('businessType');
                }}
                aria-invalid={Boolean(fieldErrors.businessType)}
                placeholder="Restaurant, Cafe, Hotel..."
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.businessType && (
                <p className="text-xs text-destructive">{fieldErrors.businessType}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slug" className="text-foreground">
                URL Slug *
              </Label>
              <Input
                id="slug"
                name="slug"
                type="text"
                required
                value={slug}
                onChange={(event) => {
                  setSlugEditedManually(true);
                  setSlug(event.target.value);
                  clearFieldError('slug');
                }}
                onBlur={() => {
                  if (slug.trim()) {
                    setSlug(normalizeSlug(slug));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.slug)}
                aria-describedby={fieldErrors.slug ? 'slug-error' : 'slug-hint'}
                placeholder="tomoca-bole"
                className="h-10 border-border bg-card font-mono text-sm text-foreground"
              />
              {fieldErrors.slug ? (
                <p id="slug-error" className="text-xs text-destructive">
                  {fieldErrors.slug}
                </p>
              ) : (
                <p id="slug-hint" className="text-xs text-muted-foreground">
                  Public menu path preview:{' '}
                  <span className="font-mono text-foreground">
                    /m/{normalizedPreviewSlug || 'your-slug'}
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-foreground">
                  Initial Status
                </Label>
                <select
                  id="status"
                  name="status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value as 'DRAFT' | 'ACTIVE');
                    clearFieldError('status');
                  }}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="defaultLocale" className="text-foreground">
                Default Language
              </Label>
              <select
                id="defaultLocale"
                name="defaultLocale"
                value={defaultLocale}
                onChange={(event) => {
                  setDefaultLocale(event.target.value as LocaleValue);
                  clearFieldError('defaultLocale');
                }}
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              >
                <option value="EN">English (EN)</option>
                <option value="AM">Amharic (AM)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-foreground">
                Phone Number (optional)
              </Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  clearFieldError('phone');
                }}
                aria-invalid={Boolean(fieldErrors.phone)}
                placeholder="+251 11 000 0000"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.phone ? (
                <p className="text-xs text-destructive">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addressEn" className="text-foreground">
                Location / Address (optional)
              </Label>
              <Input
                id="addressEn"
                name="addressEn"
                type="text"
                value={addressEn}
                onChange={(event) => {
                  setAddressEn(event.target.value);
                  clearFieldError('addressEn');
                }}
                aria-invalid={Boolean(fieldErrors.addressEn)}
                placeholder="Bole Medhanialem, Addis Ababa"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.addressEn ? (
                <p className="text-xs text-destructive">{fieldErrors.addressEn}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="descriptionEn" className="text-foreground">
              Short Description (optional)
            </Label>
            <textarea
              id="descriptionEn"
              name="descriptionEn"
              rows={2}
              value={descriptionEn}
              onChange={(event) => {
                setDescriptionEn(event.target.value);
                clearFieldError('descriptionEn');
              }}
              placeholder="Specialty coffee house and all-day café..."
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
            />
            {fieldErrors.descriptionEn ? (
              <p className="text-xs text-destructive">{fieldErrors.descriptionEn}</p>
            ) : null}
          </div>
        </fieldset>
        ) : null}

        {currentStep === 1 ? (
        <fieldset disabled={isSubmitting} className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Brand &amp; Appearance
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="logoUrl" className="text-foreground">Logo URL (optional)</Label>
              <Input
                id="logoUrl"
                name="logoUrl"
                type="url"
                maxLength={2048}
                value={logoUrl}
                onChange={(event) => {
                  setLogoUrl(event.target.value);
                  if (event.target.value) setLogoFile(null);
                  clearFieldError('logoUrl');
                }}
                aria-invalid={Boolean(fieldErrors.logoUrl)}
                placeholder="https://example.com/logo.png"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.logoUrl && (
                <p className="text-xs text-destructive">{fieldErrors.logoUrl}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="logoFile" className="text-foreground">Or upload a logo</Label>
              <Input
                id="logoFile"
                name="logoFile"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={Boolean(logoUrl)}
                onChange={(event) => {
                  setLogoFile(event.target.files?.[0] ?? null);
                  clearFieldError('logoUrl');
                }}
                className="min-h-10 border-border bg-card text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1 file:text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Use a URL or upload a JPEG, PNG, or WebP image up to 5 MB.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slogan" className="text-foreground">Slogan (optional)</Label>
              <Input
                id="slogan"
                name="slogan"
                maxLength={140}
                value={slogan}
                onChange={(event) => {
                  setSlogan(event.target.value);
                  clearFieldError('slogan');
                }}
                aria-invalid={Boolean(fieldErrors.slogan)}
                placeholder="A taste of our place"
                className="h-10 border-border bg-card text-foreground"
              />
              {fieldErrors.slogan && (
                <p className="text-xs text-destructive">{fieldErrors.slogan}</p>
              )}
            </div>
          </div>

          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-medium text-foreground">Brand palette & typography</legend>
            <div className="grid gap-4 sm:grid-cols-4">
              {([
                ['brandPrimaryColor', 'Primary color', brandPrimaryColor, setBrandPrimaryColor],
                ['brandSecondaryColor', 'Secondary color', brandSecondaryColor, setBrandSecondaryColor],
                ['brandAccentColor', 'Accent color', brandAccentColor, setBrandAccentColor],
              ] as const).map(([field, label, value, setValue]) => (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={field} className="text-foreground">{label}</Label>
                  <Input
                    id={field}
                    name={field}
                    type="color"
                    value={value}
                    onChange={(event) => {
                      setValue(event.target.value);
                      clearFieldError(field);
                    }}
                    className="h-10 w-full border-border bg-card p-1"
                  />
                  {fieldErrors[field] && (
                    <p className="text-xs text-destructive">{fieldErrors[field]}</p>
                  )}
                </div>
              ))}
              <div className="space-y-1.5">
                <Label htmlFor="brandFont" className="text-foreground">Typography</Label>
                <select
                  id="brandFont"
                  name="brandFont"
                  value={brandFont}
                  onChange={(event) => setBrandFont(event.target.value as typeof brandFont)}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                >
                  <option value="SANS">Sans serif</option>
                  <option value="SERIF">Serif</option>
                  <option value="MONO">Monospace</option>
                </select>
              </div>
            </div>
          </fieldset>
        </fieldset>
        ) : null}

        {currentStep === 2 ? (
        <fieldset disabled={isSubmitting} className="space-y-5 border-t border-border pt-6">
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Business Owner Account
          </legend>

          <div className="space-y-1.5">
            <Label htmlFor="ownerEmail" className="text-foreground">
              Owner Email Address *
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="ownerEmail"
                name="ownerEmail"
                type="email"
                required
                autoComplete="off"
                value={ownerEmail}
                onChange={(event) => {
                  const nextEmail = event.target.value;
                  setOwnerEmail(nextEmail);
                  clearFieldError('ownerEmail');
                  if (
                    lookupState.status !== 'idle' &&
                    lookupState.checkedEmail !== nextEmail.trim().toLowerCase()
                  ) {
                    setLookupState({ status: 'idle', checkedEmail: '', owner: null });
                  }
                }}
                aria-invalid={Boolean(fieldErrors.ownerEmail)}
                aria-describedby={fieldErrors.ownerEmail ? 'ownerEmail-error' : undefined}
                placeholder="owner@restaurant.example"
                className="h-10 flex-1 border-border bg-card text-foreground"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOwnerEmailCheck()}
                disabled={isSubmitting || lookupState.status === 'checking' || !ownerEmail.trim()}
                className="h-10 shrink-0 border-border bg-card px-3.5 text-foreground hover:bg-muted"
              >
                {lookupState.status === 'checking' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <>
                    <Search className="size-4" aria-hidden="true" />
                    <span>Check Account</span>
                  </>
                )}
              </Button>
            </div>
            {fieldErrors.ownerEmail ? (
              <p id="ownerEmail-error" className="text-xs text-destructive">
                {fieldErrors.ownerEmail}
              </p>
            ) : lookupState.status === 'error' ? (
              <p role="alert" className="text-xs text-destructive">
                Account lookup failed. You can retry or continue with the account details below.
              </p>
            ) : lookupState.status === 'not-found' ? (
              <p role="status" className="text-xs text-muted-foreground">
                No existing account was found. New account details are required.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                If an account with this email already exists, it will be linked as Owner without
                changing its password.
              </p>
            )}
          </div>

          {matchedExistingOwner ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-800 dark:text-emerald-300"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium">
                  Existing user found: {matchedExistingOwner.name} ({matchedExistingOwner.email})
                </p>
                <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                  This user will be assigned the Owner role for this business. No new password is
                  needed.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ownerName" className="text-foreground">
                  Owner Full Name *
                </Label>
                <Input
                  id="ownerName"
                  name="ownerName"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(event) => {
                    setOwnerName(event.target.value);
                    clearFieldError('ownerName');
                  }}
                  aria-invalid={Boolean(fieldErrors.ownerName)}
                  aria-describedby={fieldErrors.ownerName ? 'ownerName-error' : undefined}
                  placeholder="Abebe Kebede"
                  className="h-10 border-border bg-card text-foreground"
                />
                {fieldErrors.ownerName ? (
                  <p id="ownerName-error" className="text-xs text-destructive">
                    {fieldErrors.ownerName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ownerPassword" className="text-foreground">
                  Initial Owner Password *
                </Label>
                <Input
                  id="ownerPassword"
                  name="ownerPassword"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={ownerPassword}
                  onChange={(event) => {
                    setOwnerPassword(event.target.value);
                    clearFieldError('ownerPassword');
                  }}
                  aria-invalid={Boolean(fieldErrors.ownerPassword)}
                  aria-describedby={
                    fieldErrors.ownerPassword ? 'ownerPassword-error' : 'ownerPassword-hint'
                  }
                  placeholder="Minimum 8 characters"
                  className="h-10 border-border bg-card text-foreground"
                />
                {fieldErrors.ownerPassword ? (
                  <p id="ownerPassword-error" className="text-xs text-destructive">
                    {fieldErrors.ownerPassword}
                  </p>
                ) : (
                  <p id="ownerPassword-hint" className="text-xs text-muted-foreground">
                    Must be 8–128 characters. Stored securely hashed via Better Auth.
                  </p>
                )}
              </div>
            </div>
          )}
        </fieldset>
        ) : null}

        {currentStep === 3 ? (
          <section aria-labelledby="onboarding-review-title" className="space-y-5">
            <div>
              <h2 id="onboarding-review-title" className="text-base font-semibold text-foreground">
                Review business setup
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Confirm these details before creating the workspace.
              </p>
            </div>
            <dl className="grid gap-x-6 gap-y-4 rounded-lg border border-border bg-muted/40 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Business name</dt>
                <dd className="mt-1 text-sm font-medium text-foreground">{nameEn}</dd>
                {nameAm ? <dd className="mt-0.5 text-sm text-muted-foreground" lang="am">{nameAm}</dd> : null}
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Public menu</dt>
                <dd className="mt-1 font-mono text-sm text-foreground">/m/{normalizedPreviewSlug}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Category and status</dt>
                <dd className="mt-1 text-sm text-foreground">{hospitalityType} · {businessType} · {status}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Default language</dt>
                <dd className="mt-1 text-sm text-foreground">{defaultLocale === 'AM' ? 'Amharic' : 'English'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Owner</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {matchedExistingOwner?.name ?? ownerName} · {ownerEmail.trim().toLowerCase()}
                </dd>
                <dd className="mt-0.5 text-xs text-muted-foreground">
                  {matchedExistingOwner
                    ? 'Existing account will be assigned as Owner.'
                    : 'If this email already has an account, that account will be assigned; otherwise a new account will be created.'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Brand palette</dt>
                <dd className="mt-1 flex items-center gap-2 text-sm text-foreground">
                  {[brandPrimaryColor, brandSecondaryColor, brandAccentColor].map((color) => (
                    <span
                      key={color}
                      aria-label={color}
                      className="size-5 rounded-full border border-border"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <span>{brandFont.toLowerCase()}</span>
                </dd>
              </div>
            </dl>
          </section>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/70 px-6 py-4">
        <Link
          href="/platform"
          className="text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          Cancel
        </Link>

        <div className="flex items-center gap-2">
          {currentStep > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setCurrentStep((step) => Math.max(step - 1, 0))}
            >
              Back
            </Button>
          ) : null}
          {currentStep < ONBOARDING_STEPS.length - 1 ? (
            <Button
              type="submit"
              disabled={isSubmitting || (currentStep === 2 && lookupState.status === 'checking')}
              className="h-10 px-5"
            >
              Continue
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Creating Business...</span>
                </>
              ) : (
                <span>Create Business &amp; Assign Owner</span>
              )}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
