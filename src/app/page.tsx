export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
          Hospitality SaaS — Foundation
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
          Digital QR Menus &amp; Guest Experience Platform
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          Multi-tenant hospitality foundation running on Next.js App Router with Tailwind CSS v4.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-stone-200 bg-stone-50 p-5">
            <h2 className="text-sm font-semibold text-stone-900">English</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              Bilingual digital menus, business workspaces, and anonymous guest feedback.
            </p>
          </section>

          <section className="rounded-xl border border-stone-200 bg-stone-50 p-5" lang="am">
            <h2 className="text-sm font-semibold text-stone-900">አማርኛ (Amharic)</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              ለምግብ ቤቶች እና ካፌዎች የQR ዲጂታል ሜኑ እና የእንግዳ አስተያየት መድረክ።
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-stone-100 pt-6 text-sm text-stone-600">
          <a
            href="/api/health"
            className="inline-flex items-center rounded-lg bg-stone-900 px-4 py-2 font-medium text-white transition hover:bg-stone-800"
          >
            Check Health Endpoint
          </a>
          <span className="font-mono text-xs text-stone-500">GET /api/health</span>
        </div>
      </div>
    </main>
  );
}
