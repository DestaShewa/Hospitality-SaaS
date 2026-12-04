'use client';

export default function BusinessQrCodeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
      <h1 className="text-xl font-semibold text-stone-900">QR code unavailable</h1>
      <p className="mt-2 text-sm text-stone-600">
        We couldn’t load the QR code. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
      >
        Try again
      </button>
    </section>
  );
}
