'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function PlatformError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Platform administration page failed.', {
      digest: error.digest ?? 'unavailable',
    });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col justify-center px-4 py-12">
      <section className="rounded-xl border border-border bg-card p-6 text-card-foreground sm:p-8">
        <p className="text-sm font-semibold text-destructive">Unable to load this page</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          Platform administration encountered a problem
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your changes have not been confirmed. Try loading the page again. If the problem
          continues, contact your platform administrator with the support reference below.
        </p>
        {error.digest ? (
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            Support reference: {error.digest}
          </p>
        ) : null}
        <Button type="button" className="mt-6" onClick={() => reset()}>
          Try again
        </Button>
      </section>
    </main>
  );
}
