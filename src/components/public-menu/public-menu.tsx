'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import { PublicFeedbackForm } from '@/components/public-menu/public-feedback-form';
import {
  AddToOrderButton,
  GuestRequestProvider,
} from '@/components/public-menu/guest-request-experience';
import { MenuVisitBeacon } from '@/components/public-menu/menu-visit-beacon';
import type { PublicMenu } from '@/modules/menu/public-menu-service';

type MenuLanguage = 'en' | 'am';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const copy = {
  en: {
    menu: 'Our menu',
    menuDescription: 'Made with care. Served with warmth.',
    categories: 'Explore the menu',
    unavailable: 'Unavailable',
    emptyTitle: 'Our menu is being prepared',
    emptyDescription: 'Please check back soon.',
    noItems: 'No items are available in this section yet.',
    phone: 'Call',
    email: 'Email',
    website: 'Website',
    hours: 'Hours',
    location: 'Location',
    language: 'Language',
    brand: 'A taste of our place',
    otherMenus: 'Explore other menus',
    menuHours: 'Menu hours',
    chefRecommended: "Chef's recommendation",
    ingredients: 'Ingredients',
    allergens: 'Allergens',
    allergenInfoMissing: 'Allergen information not provided',
    dietary: 'Dietary',
    choices: 'Choices',
    required: 'Required',
    priceAdded: 'extra',
    social: 'Follow us',
    search: 'Search the menu',
    searchPlaceholder: 'Find dishes, drinks, or ingredients',
    clearSearch: 'Clear search',
    noSearchResults: 'No menu items match your search.',
    noChoices: 'No choices are currently available.',
  },
  am: {
    menu: 'የእኛ ምናሌ',
    menuDescription: 'በጥንቃቄ የተዘጋጀ፣ በፍቅር የቀረበ።',
    categories: 'ምናሌውን ይመልከቱ',
    unavailable: 'አሁን የለም',
    emptyTitle: 'ምናሌው በዝግጅት ላይ ነው',
    emptyDescription: 'እባክዎ በቅርቡ ይመለሱ።',
    noItems: 'በዚህ ክፍል ውስጥ ገና የሚቀርብ ነገር የለም።',
    phone: 'ይደውሉ',
    email: 'ኢሜይል',
    website: 'ድረ ገጽ',
    hours: 'የስራ ሰዓት',
    location: 'አድራሻ',
    language: 'ቋንቋ',
    brand: 'የእኛን ጣዕም ይቅመሱ',
    otherMenus: 'ሌሎች ምናሌዎችን ይመልከቱ',
    menuHours: 'የምናሌ ሰዓት',
    chefRecommended: 'የሼፍ ምርጫ',
    ingredients: 'ግብዓቶች',
    allergens: 'አለርጂ አስነሺዎች',
    allergenInfoMissing: 'የአለርጂ አስነሺ መረጃ አልተሰጠም',
    dietary: 'የምግብ አይነት',
    choices: 'ምርጫዎች',
    required: 'አስፈላጊ',
    priceAdded: 'ተጨማሪ',
    social: 'ይከተሉን',
    search: 'ምናሌውን ይፈልጉ',
    searchPlaceholder: 'ምግብ፣ መጠጥ ወይም ግብዓት ይፈልጉ',
    clearSearch: 'ፍለጋውን ያጽዱ',
    noSearchResults: 'ከፍለጋዎ ጋር የሚዛመድ ምግብ አልተገኘም።',
    noChoices: 'በአሁኑ ጊዜ ምርጫዎች አይገኙም።',
  },
} as const;

const dietaryLabels: Record<string, { en: string; am: string }> = {
  VEGETARIAN: { en: 'Vegetarian', am: 'ቬጀቴሪያን' },
  VEGAN: { en: 'Vegan', am: 'ቪጋን' },
  GLUTEN_FREE: { en: 'Gluten-free', am: 'ከግሉተን ነፃ' },
  DAIRY_FREE: { en: 'Dairy-free', am: 'ከወተት ነፃ' },
  HALAL: { en: 'Halal', am: 'ሀላል' },
  SPICY: { en: 'Spicy', am: 'በርበሬ ያለው' },
};

const allergenLabels: Record<string, { en: string; am: string }> = {
  GLUTEN: { en: 'Gluten', am: 'ግሉተን' },
  CRUSTACEANS: { en: 'Crustaceans', am: 'ቅርፊት ያላቸው የባህር ምግቦች' },
  EGGS: { en: 'Eggs', am: 'እንቁላል' },
  FISH: { en: 'Fish', am: 'ዓሳ' },
  PEANUTS: { en: 'Peanuts', am: 'ኦቾሎኒ' },
  SOY: { en: 'Soy', am: 'አኩሪ አተር' },
  MILK: { en: 'Milk', am: 'ወተት' },
  TREE_NUTS: { en: 'Tree nuts', am: 'የዛፍ ፍሬዎች' },
  CELERY: { en: 'Celery', am: 'ሴሌሪ' },
  MUSTARD: { en: 'Mustard', am: 'ሰናፍጭ' },
  SESAME: { en: 'Sesame', am: 'ሰሊጥ' },
  SULPHITES: { en: 'Sulphites', am: 'ሰልፋይቶች' },
  LUPIN: { en: 'Lupin', am: 'ሉፒን' },
  MOLLUSCS: { en: 'Molluscs', am: 'ሞለስኮች' },
};

function localized(amharic: string | null, english: string | null, language: MenuLanguage) {
  const preferred = language === 'am' ? amharic : english;
  const fallback = language === 'am' ? english : amharic;
  return preferred?.trim() || fallback?.trim() || '';
}

function safeWebUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function safePhone(value: string | null) {
  if (!value) return null;
  const number = value.replace(/[^\d+]/g, '');
  return number ? `tel:${number}` : null;
}

function safeWhatsAppUrl(value: string | null) {
  if (!value) return null;
  const number = value.replace(/\D/g, '');
  return number ? `https://wa.me/${number}` : null;
}

function formatPrice(price: string, currency: string, language: MenuLanguage) {
  return new Intl.NumberFormat(language, {
    style: 'currency',
    currency,
  }).format(Number(price));
}

export function PublicMenuView({
  menu,
  language,
}: {
  menu: PublicMenu;
  language: MenuLanguage;
}) {
  const text = copy[language];
  const { business, categories } = menu;
  const [search, setSearch] = useState('');
  const searchTerm = search.trim().toLowerCase();
  const visibleCategories = useMemo(() => {
    if (!searchTerm) return categories;

    return categories.flatMap((category) => {
      const categoryMatches = [
        category.nameEn,
        category.nameAm,
        category.descriptionEn,
        category.descriptionAm,
      ]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(searchTerm));
      const items = categoryMatches
        ? category.items
        : category.items.filter((item) =>
            [
              item.nameEn,
              item.nameAm,
              item.descriptionEn,
              item.descriptionAm,
              item.ingredientsEn,
              item.ingredientsAm,
              item.specialLabelEn,
              item.specialLabelAm,
              ...item.dietaryTags,
              ...item.allergens,
            ]
              .filter(Boolean)
              .some((value) => value?.toLowerCase().includes(searchTerm))
          );
      return items.length > 0 ? [{ ...category, items }] : [];
    });
  }, [categories, searchTerm]);
  const logoUrl = safeWebUrl(business.logoUrl);
  const coverImageUrl = safeWebUrl(business.coverImageUrl);
  const websiteUrl = safeWebUrl(business.website);
  const facebookUrl = safeWebUrl(business.facebookUrl);
  const instagramUrl = safeWebUrl(business.instagramUrl);
  const tiktokUrl = safeWebUrl(business.tiktokUrl);
  const contactEmail = business.email;
  const scheduledMenuHours = menu.menu.availability
    .map((hours) => (
      hours.isClosed || !hours.opensAt || !hours.closesAt
        ? `${DAYS[hours.dayOfWeek] ?? 'Day'} closed`
        : `${DAYS[hours.dayOfWeek] ?? 'Day'} ${hours.opensAt}–${hours.closesAt}`
    ))
    .join(', ');
  const openingHoursText =
    business.openingHoursText ?? (scheduledMenuHours || null);
  const phoneUrl = safePhone(business.phone);
  const whatsappUrl = safeWhatsAppUrl(business.whatsapp);
  const fontClass = {
    SANS: 'font-sans',
    SERIF: 'font-serif',
    MONO: 'font-mono',
  }[business.brandFont];
  const location = [
    localized(business.addressAm, business.addressEn, language),
    business.city,
    business.country,
  ]
    .filter(Boolean)
    .join(', ');

  const publicMenuPath = menu.menu.isDefault
    ? `/m/${encodeURIComponent(business.slug)}`
    : `/m/${encodeURIComponent(business.slug)}/${encodeURIComponent(menu.menu.slug)}`;

  return (
    <GuestRequestProvider
      businessSlug={business.slug}
      menuSlug={menu.menu.slug}
      currency={menu.menu.currency}
      language={language}
    >
    <main
      lang={language}
      dir="ltr"
      className={`min-h-screen text-stone-900 ${fontClass}`}
      style={{ backgroundColor: business.brandSecondaryColor }}
    >
      <MenuVisitBeacon slug={business.slug} />
      <header
        className="relative overflow-hidden text-white"
        style={{ backgroundColor: business.brandPrimaryColor }}
      >
        {coverImageUrl && (
          <>
            <Image
              src={coverImageUrl}
              alt=""
              fill
              priority
              unoptimized
              sizes="100vw"
              className="object-cover opacity-25"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-black/35" />
          </>
        )}
        <div className="absolute -right-24 -top-32 size-80 rounded-full border border-white/10" />
        <div className="absolute -right-4 -top-12 size-52 rounded-full border border-white/10" />
        <div className="relative mx-auto max-w-6xl px-5 pb-12 pt-5 sm:px-8 sm:pb-16">
          <div className="flex items-center justify-between gap-4">
            <a
              href="#menu"
              className="text-xs font-semibold uppercase tracking-[0.22em] text-white/75 hover:text-white"
            >
              {text.brand}
            </a>
            <nav aria-label={text.language} className="flex rounded-full bg-white/10 p-1 text-sm">
              <a
                href={`${publicMenuPath}?lang=en`}
                aria-current={language === 'en' ? 'page' : undefined}
                className={`min-h-9 rounded-full px-3 py-2 font-medium transition ${
                  language === 'en' ? 'text-white' : 'text-white hover:bg-white/10'
                }`}
                style={language === 'en' ? { backgroundColor: business.brandAccentColor, color: business.brandPrimaryColor } : undefined}
              >
                EN
              </a>
              <a
                href={`${publicMenuPath}?lang=am`}
                aria-current={language === 'am' ? 'page' : undefined}
                lang="am"
                className={`min-h-9 rounded-full px-3 py-2 font-medium transition ${
                  language === 'am' ? 'text-white' : 'text-white hover:bg-white/10'
                }`}
                style={language === 'am' ? { backgroundColor: business.brandAccentColor, color: business.brandPrimaryColor } : undefined}
              >
                አማ
              </a>
            </nav>
          </div>

          <div className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt=""
                width={88}
                height={88}
                unoptimized
                className="mx-auto mb-5 size-20 rounded-full border border-white/20 object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full border border-amber-200/50 text-2xl text-amber-100"
              >
                ✦
              </div>
            )}
            <p
              className="text-xs font-semibold uppercase tracking-[0.24em]"
              style={{ color: business.brandAccentColor }}
            >
              {text.menu}
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-6xl">
              {localized(business.nameAm, business.nameEn, language)}
            </h1>
            {(business.descriptionEn || business.descriptionAm) && (
              <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/75 sm:text-base">
                {localized(business.descriptionAm, business.descriptionEn, language)}
              </p>
            )}
            <p className="mt-4 text-sm text-amber-100/90">
              {business.slogan || text.menuDescription}
            </p>
          </div>

          {(location || openingHoursText || phoneUrl || websiteUrl || contactEmail || whatsappUrl || facebookUrl || instagramUrl || tiktokUrl) && (
            <div className="mx-auto mt-9 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-xs text-white/80 sm:text-sm">
              {location && (
                <span>
                  <span className="font-semibold text-white">{text.location}: </span>
                  {location}
                </span>
              )}
              {openingHoursText && (
                <span>
                  <span className="font-semibold text-white">{text.hours}: </span>
                  {openingHoursText}
                </span>
              )}
              {phoneUrl && (
                <a className="underline decoration-white/30 underline-offset-4" href={phoneUrl}>
                  {text.phone}
                </a>
              )}
              {whatsappUrl && (
                <a
                  className="underline decoration-white/30 underline-offset-4"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              )}
              {contactEmail && (
                <a
                  className="underline decoration-white/30 underline-offset-4"
                  href={`mailto:${encodeURIComponent(contactEmail)}`}
                >
                  {text.email}
                </a>
              )}
              {websiteUrl && (
                <a
                  className="underline decoration-white/30 underline-offset-4"
                  href={websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {text.website}
                </a>
              )}
              {facebookUrl && (
                <a className="underline decoration-white/30 underline-offset-4" href={facebookUrl} target="_blank" rel="noreferrer" aria-label={`${text.social}: Facebook`}>Facebook</a>
              )}
              {instagramUrl && (
                <a className="underline decoration-white/30 underline-offset-4" href={instagramUrl} target="_blank" rel="noreferrer" aria-label={`${text.social}: Instagram`}>Instagram</a>
              )}
              {tiktokUrl && (
                <a className="underline decoration-white/30 underline-offset-4" href={tiktokUrl} target="_blank" rel="noreferrer" aria-label={`${text.social}: TikTok`}>TikTok</a>
              )}
            </div>
          )}
          <div className="mx-auto mt-5 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-white/75">
            <span>{localized(menu.menu.nameAm, menu.menu.nameEn, language)}</span>
            {menu.menu.availability.length > 0 && (
              <span>
                {text.menuHours}:{' '}
                {menu.menu.availability
                  .filter((hours) => !hours.isClosed && hours.opensAt && hours.closesAt)
                  .map((hours) => `${DAYS[hours.dayOfWeek]} ${hours.opensAt}–${hours.closesAt}`)
                  .join(', ') || '—'}
              </span>
            )}
          </div>
        </div>
      </header>

      <div id="menu" className="scroll-mt-24">
        {menu.availableMenus.length > 1 && (
          <nav aria-label={text.otherMenus} className="border-b border-stone-200 bg-white">
            <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8">
              {menu.availableMenus.map((availableMenu) => (
                <a
                  key={availableMenu.id}
                  href={`/m/${encodeURIComponent(business.slug)}/${encodeURIComponent(availableMenu.slug)}?lang=${language}`}
                  aria-current={availableMenu.id === menu.menu.id ? 'page' : undefined}
                  className={`shrink-0 rounded-full border px-3 py-2 text-sm ${
                    availableMenu.id === menu.menu.id
                      ? 'border-[#183d32] bg-[#183d32] text-white'
                      : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {localized(availableMenu.nameAm, availableMenu.nameEn, language)}
                </a>
              ))}
            </div>
          </nav>
        )}
        {categories.length > 0 && (
          <nav
            aria-label={text.categories}
            className="sticky top-0 z-10 border-b border-stone-200/80 bg-[#f7f5ef]/95 backdrop-blur"
          >
            <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3.5 sm:px-8">
              {visibleCategories.map((category, index) => (
                <a
                  key={`${category.nameEn}-${index}`}
                  href={`#category-${index}`}
                  className="shrink-0 rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-[#183d32] hover:text-[#183d32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#183d32]"
                >
                  {localized(category.nameAm, category.nameEn, language)}
                </a>
              ))}
            </div>
          </nav>
        )}

        <div className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-14">
          {categories.length === 0 ? (
            <section className="rounded-3xl border border-dashed border-stone-300 bg-white/70 px-6 py-16 text-center">
              <h2 className="text-xl font-semibold text-stone-900">{text.emptyTitle}</h2>
              <p className="mt-2 text-sm text-stone-600">{text.emptyDescription}</p>
            </section>
          ) : (
            <div className="space-y-8 sm:space-y-10">
              <div className="mx-auto max-w-2xl">
                <label htmlFor="public-menu-search" className="block text-sm font-semibold text-stone-800">
                  {text.search}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="public-menu-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={text.searchPlaceholder}
                    className="min-h-12 min-w-0 flex-1 rounded-full border border-stone-300 bg-white px-4 text-sm outline-none focus-visible:border-[#183d32] focus-visible:ring-3 focus-visible:ring-[#183d32]/15"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="min-h-11 rounded-full px-3 text-sm font-medium text-stone-600 underline underline-offset-2"
                    >
                      {text.clearSearch}
                    </button>
                  )}
                </div>
              </div>
              {visibleCategories.length === 0 ? (
                <p role="status" className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-8 text-center text-sm text-stone-600">
                  {text.noSearchResults}
                </p>
              ) : (
              <div className="space-y-12 sm:space-y-16">
              {visibleCategories.map((category, categoryIndex) => (
                <section
                  id={`category-${categoryIndex}`}
                  key={`${category.nameEn}-${categoryIndex}`}
                  className="scroll-mt-24"
                >
                  <div className="mb-5 flex items-end justify-between gap-4 border-b border-stone-200 pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">
                        {text.menu}
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                        {localized(category.nameAm, category.nameEn, language)}
                      </h2>
                    </div>
                    <span className="pb-1 text-sm text-stone-500">
                      {category.items.length}
                    </span>
                  </div>
                  {(category.descriptionEn || category.descriptionAm) && (
                    <p className="mb-5 max-w-2xl text-sm leading-6 text-stone-600">
                      {localized(category.descriptionAm, category.descriptionEn, language)}
                    </p>
                  )}

                  {category.items.length > 0 ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {category.items.map((item, itemIndex) => {
                        const imageUrl = safeWebUrl(item.imageUrl);
                        const now = Date.now();
                        const isInSpecialWindow =
                          (!item.availableFrom || new Date(item.availableFrom).getTime() <= now) &&
                          (!item.availableUntil || new Date(item.availableUntil).getTime() > now);
                        const specialLabel = isInSpecialWindow
                          ? localized(item.specialLabelAm, item.specialLabelEn, language)
                          : '';
                        const discountedPrice = isInSpecialWindow ? item.specialPrice : null;
                        return (
                          <article
                            key={`${item.nameEn}-${itemIndex}`}
                            className={`flex min-h-28 gap-4 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_3px_15px_-12px_rgba(28,25,23,0.3)] sm:p-5 ${
                              item.isAvailable ? '' : 'bg-stone-50/80'
                            }`}
                          >
                            {imageUrl && (
                              <Image
                                src={imageUrl}
                                alt=""
                                width={104}
                                height={104}
                                unoptimized
                                className="size-20 shrink-0 rounded-xl object-cover sm:size-24"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-3">
                                <h3 className="text-base font-semibold leading-6 text-stone-900 sm:text-lg">
                                  {localized(item.nameAm, item.nameEn, language)}
                                </h3>
                                <p className="shrink-0 pt-0.5 text-right text-sm font-semibold text-[#183d32] sm:text-base">
                                  {discountedPrice && (
                                    <span className="mr-1 text-xs font-normal text-stone-500 line-through">
                                      {formatPrice(item.price, item.currency, language)}
                                    </span>
                                  )}
                                  {formatPrice(discountedPrice ?? item.price, item.currency, language)}
                                </p>
                              </div>
                              {(item.descriptionEn || item.descriptionAm) && (
                                <p className="mt-1.5 text-sm leading-6 text-stone-600">
                                  {localized(item.descriptionAm, item.descriptionEn, language)}
                                </p>
                              )}
                              {(item.isChefRecommended || specialLabel) && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {item.isChefRecommended && (
                                    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">{text.chefRecommended}</span>
                                  )}
                                  {specialLabel && (
                                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">{specialLabel}</span>
                                  )}
                                </div>
                              )}
                              <div className="mt-2 space-y-1.5">
                                {item.dietaryTags.length > 0 && (
                                  <p className="text-xs text-stone-600">
                                    <span className="font-semibold">{text.dietary}: </span>
                                    {item.dietaryTags.map((tag) => dietaryLabels[tag]?.[language] ?? tag).join(' · ')}
                                  </p>
                                )}
                                <p className="text-xs text-stone-600">
                                  <span className="font-semibold">{text.allergens}: </span>
                                  {item.allergens.length > 0
                                    ? item.allergens.map((allergen) => allergenLabels[allergen]?.[language] ?? allergen).join(' · ')
                                    : text.allergenInfoMissing}
                                </p>
                              </div>
                              {item.ingredientsEn || item.ingredientsAm ? (
                                <p className="mt-2 text-xs leading-5 text-stone-600">
                                  <span className="font-semibold">{text.ingredients}: </span>
                                  {localized(item.ingredientsAm, item.ingredientsEn, language)}
                                </p>
                              ) : null}
                              {item.optionGroups.length > 0 && (
                                <div className="mt-3 space-y-2 border-t border-stone-100 pt-2">
                                  <p className="text-xs font-semibold text-stone-700">{text.choices}</p>
                                  {item.optionGroups.map((group, groupIndex) => (
                                    <div key={`${group.nameEn}-${groupIndex}`} className="text-xs text-stone-600">
                                      <p className="font-medium text-stone-800">
                                        {localized(group.nameAm, group.nameEn, language)}
                                        {group.isRequired && <span className="ml-1 text-rose-700">· {text.required}</span>}
                                      </p>
                                      {group.options.length === 0 ? (
                                        <p>{text.noChoices}</p>
                                      ) : (
                                        <p>
                                          {group.options.map((option, optionIndex) => {
                                            const delta = Number(option.priceDelta);
                                            return (
                                              <span key={`${option.nameEn}-${optionIndex}`}>
                                                {optionIndex > 0 ? ' · ' : ''}
                                                {localized(option.nameAm, option.nameEn, language)}
                                                {delta > 0 ? ` (+${formatPrice(option.priceDelta, item.currency, language)} ${text.priceAdded})` : ''}
                                              </span>
                                            );
                                          })}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {!item.isAvailable && (
                                <span className="mt-3 inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                                  {text.unavailable}
                                </span>
                              )}
                              <AddToOrderButton item={item} language={language} />
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-stone-300 px-5 py-6 text-sm text-stone-500">
                      {text.noItems}
                    </p>
                  )}
                </section>
              ))}
              </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 pb-10 sm:px-8 sm:pb-14">
        <PublicFeedbackForm slug={business.slug} language={language} />
      </div>

      <footer className="border-t border-stone-200 bg-white px-5 py-6 text-center text-xs text-stone-500">
        {localized(business.nameAm, business.nameEn, language)}
      </footer>
    </main>
    </GuestRequestProvider>
  );
}
