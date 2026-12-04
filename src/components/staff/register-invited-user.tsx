'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function RegisterInvitedUser({ token }: { token: string }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [createdEmail, setCreatedEmail] = useState('');
  const [businessId, setBusinessId] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setPending(true);
    try {
      const response = await fetch(`/api/invite/${encodeURIComponent(token)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password }),
      });
      const result = (await response.json()) as {
        error?: string;
        email?: string;
        businessId?: string;
      };
      if (!response.ok) throw new Error(result.error ?? 'Unable to complete account setup.');
      if (!result.email || !result.businessId) {
        throw new Error('Account setup completed without the expected sign-in details.');
      }
      setCreatedEmail(result.email);
      setBusinessId(result.businessId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to complete account setup.');
    } finally {
      setPending(false);
    }
  }

  if (createdEmail && businessId) {
    const next = `/dashboard/${encodeURIComponent(businessId)}`;
    return (
      <Card className="w-full border-stone-200">
        <CardHeader>
          <CardTitle>Account created</CardTitle>
          <CardDescription>
            Your account for {createdEmail} is ready. Sign in with the password you just created.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white"
          >
            Continue to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full border-stone-200">
      <CardHeader>
        <CardTitle>Set up your invited account</CardTitle>
        <CardDescription>
          Create your own account password to join the business. The invitation link is single-use.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-stone-700">
            Your name
            <input
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3"
            />
          </label>
          <label className="block text-sm font-medium text-stone-700">
            Create password
            <input
              required
              minLength={8}
              maxLength={128}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3"
            />
          </label>
          <label className="block text-sm font-medium text-stone-700">
            Confirm password
            <input
              required
              minLength={8}
              maxLength={128}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3"
            />
          </label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 w-full rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pending ? 'Creating account…' : 'Create account and accept invitation'}
          </button>
          <p className="text-center text-sm text-stone-600">
            Already have an account?{' '}
            <Link
              href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
              className="font-medium text-stone-900 underline"
            >
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
