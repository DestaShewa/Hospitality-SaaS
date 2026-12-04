export default function BusinessQrCodeLoading() {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Loading QR code"
      className="animate-pulse space-y-5"
    >
      <div className="h-8 w-56 rounded bg-stone-200" />
      <div className="grid gap-6 rounded-2xl border border-stone-200 bg-white p-6 md:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <div className="h-5 w-48 rounded bg-stone-200" />
          <div className="h-11 rounded bg-stone-100" />
          <div className="h-10 w-40 rounded bg-stone-200" />
        </div>
        <div className="aspect-square rounded-xl bg-stone-100" />
      </div>
      <span className="sr-only">Loading QR code…</span>
    </section>
  );
}
