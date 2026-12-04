import Image from 'next/image';
import { PublicFeedbackForm } from '@/components/public-menu/public-feedback-form';
import { MenuVisitBeacon } from '@/components/public-menu/menu-visit-beacon';
import type { PublicMenu } from '@/modules/menu/public-menu-service';

type MenuLanguage = 'en' | 'am';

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
  },
} as const;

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
  return new Intl.NumberFormat(language === 'am' ? 'am-ET' : 'en-ET', {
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
  const logoUrl = safeWebUrl(business.logoUrl);
  const websiteUrl = safeWebUrl(business.website);
  const phoneUrl = safePhone(business.phone);
  const whatsappUrl = safeWhatsAppUrl(business.whatsapp);
  const location = [
    localized(business.addressAm, business.addressEn, language),
    business.city,
    business.country,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <main lang={language} dir="ltr" className="min-h-screen bg-[#f7f5ef] text-stone-900">
      <MenuVisitBeacon slug={business.slug} />
      <header className="relative overflow-hidden bg-[#183d32] text-white">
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
                href={`/m/${encodeURIComponent(business.slug)}?lang=en`}
                aria-current={language === 'en' ? 'page' : undefined}
                className={`min-h-9 rounded-full px-3 py-2 font-medium transition ${
                  language === 'en' ? 'bg-white text-[#183d32]' : 'text-white hover:bg-white/10'
                }`}
              >
                EN
              </a>
              <a
                href={`/m/${encodeURIComponent(business.slug)}?lang=am`}
                aria-current={language === 'am' ? 'page' : undefined}
                lang="am"
                className={`min-h-9 rounded-full px-3 py-2 font-medium transition ${
                  language === 'am' ? 'bg-white text-[#183d32]' : 'text-white hover:bg-white/10'
                }`}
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
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-200">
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
            <p className="mt-4 text-sm text-amber-100/90">{text.menuDescription}</p>
          </div>

          {(location || business.openingHoursText || phoneUrl || websiteUrl || business.email || whatsappUrl) && (
            <div className="mx-auto mt-9 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-xs text-white/80 sm:text-sm">
              {location && (
                <span>
                  <span className="font-semibold text-white">{text.location}: </span>
                  {location}
                </span>
              )}
              {business.openingHoursText && (
                <span>
                  <span className="font-semibold text-white">{text.hours}: </span>
                  {business.openingHoursText}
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
              {business.email && (
                <a
                  className="underline decoration-white/30 underline-offset-4"
                  href={`mailto:${encodeURIComponent(business.email)}`}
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
            </div>
          )}
        </div>
      </header>

      <div id="menu" className="scroll-mt-24">
        {categories.length > 0 && (
          <nav
            aria-label={text.categories}
            className="sticky top-0 z-10 border-b border-stone-200/80 bg-[#f7f5ef]/95 backdrop-blur"
          >
            <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3.5 sm:px-8">
              {categories.map((category, index) => (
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
            <div className="space-y-12 sm:space-y-16">
              {categories.map((category, categoryIndex) => (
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
                                <p className="shrink-0 pt-0.5 text-sm font-semibold text-[#183d32] sm:text-base">
                                  {formatPrice(item.price, item.currency, language)}
                                </p>
                              </div>
                              {(item.descriptionEn || item.descriptionAm) && (
                                <p className="mt-1.5 text-sm leading-6 text-stone-600">
                                  {localized(item.descriptionAm, item.descriptionEn, language)}
                                </p>
                              )}
                              {!item.isAvailable && (
                                <span className="mt-3 inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                                  {text.unavailable}
                                </span>
                              )}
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
      </div>

      <div className="mx-auto max-w-6xl px-5 pb-10 sm:px-8 sm:pb-14">
        <PublicFeedbackForm slug={business.slug} language={language} />
      </div>

      <footer className="border-t border-stone-200 bg-white px-5 py-6 text-center text-xs text-stone-500">
        {localized(business.nameAm, business.nameEn, language)}
      </footer>
    </main>
  );
}
