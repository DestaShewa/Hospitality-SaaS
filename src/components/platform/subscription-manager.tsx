'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';

interface SubscriptionManagerProps {
  businessId: string;
  businessStatus: 'DRAFT' | 'ACTIVE' | 'SUSPENDED';
  subscription: {
    planName: string;
    status: SubscriptionStatus;
    startsAt: string;
    endsAt: string | null;
    notes: string | null;
  } | null;
  suspensionReason: string | null;
}

function toDateInput(value: string) {
  return value.slice(0, 10);
}

export function SubscriptionManager({
  businessId,
  businessStatus,
  subscription,
}: SubscriptionManagerProps) {
  const router = useRouter();
  const [planName, setPlanName] = useState(subscription?.planName ?? 'PILOT');
  const [status, setStatus] = useState<SubscriptionStatus>(subscription?.status ?? 'TRIAL');
  const [startsAt, setStartsAt] = useState(
    subscription ? toDateInput(subscription.startsAt) : new Date().toISOString().slice(0, 10)
  );
  const [endsAt, setEndsAt] = useState(
    subscription?.endsAt ? toDateInput(subscription.endsAt) : ''
  );
  const [notes, setNotes] = useState(subscription?.notes ?? '');
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch(
        `/api/platform/businesses/${encodeURIComponent(businessId)}/subscription`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planName,
            status,
            startsAt: new Date(`${startsAt}T00:00:00.000Z`).toISOString(),
            endsAt: endsAt ? new Date(`${endsAt}T23:59:59.999Z`).toISOString() : null,
            notes,
          }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update subscription.');
      setMessage('Subscription updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update subscription.');
    } finally {
      setPending(false);
    }
  }

  async function setStatusAction(action: 'SUSPEND' | 'REACTIVATE') {
    if (action === 'SUSPEND' && !window.confirm('Suspend this business and restrict public and dashboard access?')) {
      return;
    }
    setPending(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch(
        `/api/platform/businesses/${encodeURIComponent(businessId)}/subscription`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, reason: action === 'SUSPEND' ? reason : null }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update business status.');
      setMessage(action === 'SUSPEND' ? 'Business suspended.' : 'Business reactivated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update business status.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border border-stone-200 bg-white">
      <div className="border-b border-stone-200 px-6 py-4">
        <h2 className="text-sm font-semibold text-stone-900">Subscription &amp; Access</h2>
      </div>
      <div className="grid gap-6 px-6 py-6 lg:grid-cols-2">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Plan
              <select
                value={planName}
                onChange={(event) => setPlanName(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="PILOT">Pilot</option>
                <option value="STANDARD">Standard</option>
                <option value="PREMIUM">Premium</option>
              </select>
            </label>
            <label className="text-sm font-medium text-stone-700">
              Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as SubscriptionStatus)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="TRIAL">Trial</option>
                <option value="ACTIVE">Active</option>
                <option value="PAST_DUE">Past due</option>
                <option value="CANCELED">Canceled</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Start date
              <input
                type="date"
                required
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              End date
              <input
                type="date"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-sm font-medium text-stone-700">
            Administrative notes
            <textarea
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="min-h-10 rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Save subscription
          </button>
        </form>

        <div className="space-y-4">
          <label className="block text-sm font-medium text-stone-700">
            Suspension reason
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </label>
          {businessStatus === 'SUSPENDED' ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => setStatusAction('REACTIVATE')}
              className="min-h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Reactivate business
            </button>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => setStatusAction('SUSPEND')}
              className="min-h-10 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Suspend business
            </button>
          )}
        </div>
      </div>
      {message && <p aria-live="polite" className="px-6 pb-5 text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="px-6 pb-5 text-sm text-rose-700">{error}</p>}
    </section>
  );
}
