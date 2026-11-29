export default function PlatformLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading platform businesses">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-stone-200" />
          <div className="h-7 w-56 animate-pulse rounded bg-stone-200" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-stone-200" />
      </div>

      <div className="grid grid-cols-1 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[0, 1, 2].map((index) => (
          <div key={index} className="space-y-2 px-5 py-4">
            <div className="h-3 w-24 animate-pulse rounded bg-stone-200" />
            <div className="h-7 w-12 animate-pulse rounded bg-stone-200" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-5 py-3.5">
          <div className="h-9 w-64 animate-pulse rounded-lg bg-stone-200" />
        </div>
        <div className="divide-y divide-stone-100">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between px-5 py-4">
              <div className="space-y-1.5">
                <div className="h-4 w-44 animate-pulse rounded bg-stone-200" />
                <div className="h-3 w-28 animate-pulse rounded bg-stone-100" />
              </div>
              <div className="h-4 w-24 animate-pulse rounded bg-stone-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
