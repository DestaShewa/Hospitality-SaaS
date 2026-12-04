'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AcceptInvitation({ token }: { token: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function accept() {
    setStatus('loading');
    setMessage('');
    try {
      const response = await fetch(`/api/invite/${encodeURIComponent(token)}`, {
        method: 'POST',
      });
      const result = (await response.json()) as { error?: string; businessId?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to accept invitation.');
      setStatus('success');
      setMessage('Invitation accepted. Opening the business workspace…');
      setTimeout(() => router.push(`/dashboard/${result.businessId}`), 600);
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Unable to accept invitation.');
    }
  }

  return (
    <Card className="w-full border-stone-200">
      <CardHeader>
        <CardTitle>Accept business invitation</CardTitle>
        <CardDescription>
          Sign in with the email address invited to this business before accepting.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {status !== 'success' ? (
          <button
            type="button"
            disabled={status === 'loading'}
            onClick={accept}
            className="min-h-11 w-full rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {status === 'loading' ? 'Accepting…' : 'Accept invitation'}
          </button>
        ) : null}
        {message && (
          <p
            aria-live="polite"
            className={`mt-4 text-sm ${status === 'error' ? 'text-rose-700' : 'text-emerald-700'}`}
          >
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
