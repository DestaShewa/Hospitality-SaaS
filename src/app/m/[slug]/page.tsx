import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { PublicMenuView } from '@/components/public-menu/public-menu';
import { resolvePublicMenu } from '@/modules/menu/public-menu-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Digital Menu | Hospitality SaaS',
  robots: { index: true, follow: true },
};

interface PublicMenuPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
}

export default async function PublicMenuPage({ params, searchParams }: PublicMenuPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestedLanguage = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const result = await resolvePublicMenu(slug);

  if (result.kind === 'not-found') {
    notFound();
  }

  if (result.kind === 'redirect') {
    const languageQuery =
      requestedLanguage === 'en' || requestedLanguage === 'am'
        ? `?lang=${requestedLanguage}`
        : '';
    redirect(
      `/m/${encodeURIComponent(result.slug)}${result.menuSlug ? `/${encodeURIComponent(result.menuSlug)}` : ''}${languageQuery}`
    );
  }

  const language =
    requestedLanguage === 'en' || requestedLanguage === 'am'
      ? requestedLanguage
      : result.menu.business.defaultLocale === 'AM'
        ? 'am'
        : 'en';

  return <PublicMenuView menu={result.menu} language={language} />;
}
