'use client';

import { useState, type FormEvent } from 'react';

export function PasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    setError('');

    try {
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const result = (await response.json()) as {
        error?: { code?: string; message?: string };
      };

      if (!response.ok) {
        setError(
          result.error?.code === 'PASSWORD_CHANGE_REJECTED'
            ? 'The current password was not accepted. Check it and try again.'
            : result.error?.message ?? 'Unable to change your password.'
        );
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Password updated. Other active sessions have been signed out.');
    } catch {
      setError('Unable to change your password. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-5">
      <label className="block text-sm font-medium text-stone-800">
        Current password
        <input
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        />
      </label>
      <label className="block text-sm font-medium text-stone-800">
        New password
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        />
        <span className="mt-1 block text-xs font-normal text-stone-500">Use 8–128 characters.</span>
      </label>
      <label className="block text-sm font-medium text-stone-800">
        Confirm new password
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-lg bg-stone-900 px-5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? 'Updating…' : 'Update password'}
      </button>
      {message && <p role="status" className="text-sm font-medium text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
    </form>
  );
}
