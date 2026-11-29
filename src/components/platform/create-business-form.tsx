'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createBusinessWithOwnerSchema,
  normalizeSlug,
  ownerEmailSchema,
  ownerPasswordSchema,
  slugifyBusinessName,
  type LocaleValue,
} from '@/modules/admin/schemas';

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
    | 'slug'
    | 'descriptionEn'
    | 'phone'
    | 'addressEn'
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

  const [nameEn, setNameEn] = useState('');
  const [nameAm, setNameAm] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [descriptionEn, setDescriptionEn] = useState('');
  const [phone, setPhone] = useState('');
  const [addressEn, setAddressEn] = useState('');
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

    setFieldErrors({});
    setFormError(null);

    const candidatePayload = {
      nameEn,
      nameAm,
      slug,
      descriptionEn,
      phone,
      addressEn,
      defaultLocale,
      status,
      ownerEmail,
      ownerName: matchedExistingOwner ? matchedExistingOwner.name : ownerName,
      ownerPassword: matchedExistingOwner ? undefined : ownerPassword,
    };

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
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/platform/businesses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(candidatePayload),
      });

      const responseBody = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
        business?: { id: string };
      };

      if (!response.ok) {
        if (responseBody.fieldErrors) {
          setFieldErrors(responseBody.fieldErrors);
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
    } catch {
      setFormError('Network error while onboarding business. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-stone-200 bg-white"
    >
      <div className="border-b border-stone-200 px-6 py-5">
        <h1 className="text-xl font-semibold tracking-tight text-stone-900">
          Onboard New Business
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Create a tenant business workspace and assign or provision its primary owner account.
        </p>
      </div>

      <div className="space-y-8 px-6 py-6">
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <fieldset disabled={isSubmitting} className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            1. Business Information
          </legend>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nameEn" className="text-stone-800">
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
                className="h-10 border-stone-300 bg-white text-stone-900"
              />
              {fieldErrors.nameEn ? (
                <p id="nameEn-error" className="text-xs text-rose-700">
                  {fieldErrors.nameEn}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nameAm" className="text-stone-800">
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
                className="h-10 border-stone-300 bg-white text-stone-900"
              />
              {fieldErrors.nameAm ? (
                <p id="nameAm-error" className="text-xs text-rose-700">
                  {fieldErrors.nameAm}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="slug" className="text-stone-800">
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
                className="h-10 border-stone-300 bg-white font-mono text-sm text-stone-900"
              />
              {fieldErrors.slug ? (
                <p id="slug-error" className="text-xs text-rose-700">
                  {fieldErrors.slug}
                </p>
              ) : (
                <p id="slug-hint" className="text-xs text-stone-500">
                  Public menu path preview:{' '}
                  <span className="font-mono text-stone-700">
                    /m/{normalizedPreviewSlug || 'your-slug'}
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-stone-800">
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
                  className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/15"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="defaultLocale" className="text-stone-800">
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
                className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/15"
              >
                <option value="EN">English (EN)</option>
                <option value="AM">Amharic (AM)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-stone-800">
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
                className="h-10 border-stone-300 bg-white text-stone-900"
              />
              {fieldErrors.phone ? (
                <p className="text-xs text-rose-700">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addressEn" className="text-stone-800">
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
                className="h-10 border-stone-300 bg-white text-stone-900"
              />
              {fieldErrors.addressEn ? (
                <p className="text-xs text-rose-700">{fieldErrors.addressEn}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="descriptionEn" className="text-stone-800">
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
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/15"
            />
            {fieldErrors.descriptionEn ? (
              <p className="text-xs text-rose-700">{fieldErrors.descriptionEn}</p>
            ) : null}
          </div>
        </fieldset>

        <fieldset disabled={isSubmitting} className="space-y-5 border-t border-stone-200 pt-6">
          <legend className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            2. Business Owner Account
          </legend>

          <div className="space-y-1.5">
            <Label htmlFor="ownerEmail" className="text-stone-800">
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
                className="h-10 flex-1 border-stone-300 bg-white text-stone-900"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOwnerEmailCheck()}
                disabled={isSubmitting || lookupState.status === 'checking' || !ownerEmail.trim()}
                className="h-10 shrink-0 border-stone-300 bg-white px-3.5 text-stone-900 hover:bg-stone-100"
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
              <p id="ownerEmail-error" className="text-xs text-rose-700">
                {fieldErrors.ownerEmail}
              </p>
            ) : (
              <p className="text-xs text-stone-500">
                If an account with this email already exists, it will be linked as Owner without
                changing its password.
              </p>
            )}
          </div>

          {matchedExistingOwner ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-sm text-emerald-900">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium">
                  Existing user found: {matchedExistingOwner.name} ({matchedExistingOwner.email})
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  This user will be assigned the Owner role for this business. No new password is
                  needed.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ownerName" className="text-stone-800">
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
                  className="h-10 border-stone-300 bg-white text-stone-900"
                />
                {fieldErrors.ownerName ? (
                  <p id="ownerName-error" className="text-xs text-rose-700">
                    {fieldErrors.ownerName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ownerPassword" className="text-stone-800">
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
                  className="h-10 border-stone-300 bg-white text-stone-900"
                />
                {fieldErrors.ownerPassword ? (
                  <p id="ownerPassword-error" className="text-xs text-rose-700">
                    {fieldErrors.ownerPassword}
                  </p>
                ) : (
                  <p id="ownerPassword-hint" className="text-xs text-stone-500">
                    Must be 8–128 characters. Stored securely hashed via Better Auth.
                  </p>
                )}
              </div>
            </div>
          )}
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50/70 px-6 py-4">
        <Link
          href="/platform"
          className="text-sm font-medium text-stone-600 transition hover:text-stone-900"
        >
          Cancel
        </Link>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-10 bg-stone-900 px-5 text-white hover:bg-stone-800"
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
      </div>
    </form>
  );
}
