import Link from 'next/link';

export default function PublicMenuNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
          Digital menu
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-stone-900">
          This menu isn’t available
        </h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">
          The link may be incorrect, or this business is not currently accepting visitors.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-stone-900 px-5 text-sm font-medium text-white transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        >
          Return home
        </Link>
      </section>
    </main>
  );
}
