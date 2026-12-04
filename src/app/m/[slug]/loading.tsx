export default function PublicMenuLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-label="Loading menu"
      className="min-h-screen animate-pulse bg-[#f7f5ef]"
    >
      <div className="h-72 bg-[#183d32] sm:h-80" />
      <div className="mx-auto max-w-6xl space-y-5 px-5 py-10 sm:px-8">
        <div className="h-8 w-48 rounded-lg bg-stone-200" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-28 rounded-2xl bg-white" />
          <div className="h-28 rounded-2xl bg-white" />
        </div>
      </div>
      <span className="sr-only">Loading menu…</span>
    </main>
  );
}
