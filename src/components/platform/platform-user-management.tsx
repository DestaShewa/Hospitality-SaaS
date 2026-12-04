'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

type BusinessRole = 'OWNER' | 'MANAGER' | 'STAFF';

interface PlatformUserManagementProps {
  users: Array<{
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    disabledAt: string | null;
    createdAt: string;
    createdBy: { id: string; name: string; email: string } | null;
    memberships: Array<{
      id: string;
      role: BusinessRole;
      business: { id: string; nameEn: string };
    }>;
  }>;
  businesses: Array<{ id: string; nameEn: string }>;
  invitations: Array<{
    id: string;
    email: string;
    role: BusinessRole;
    status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
    expiresAt: string;
    business: { id: string; nameEn: string };
  }>;
}

export function PlatformUserManagement({
  users,
  businesses,
  invitations,
}: PlatformUserManagementProps) {
  const router = useRouter();
  const [businessId, setBusinessId] = useState(businesses[0]?.id ?? '');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<BusinessRole>('STAFF');
  const [inviteUrl, setInviteUrl] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [pendingId, setPendingId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingId('invite');
    setError('');
    setMessage('');
    setInviteUrl('');
    try {
      const response = await fetch('/api/platform/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, email, role }),
      });
      const result = (await response.json()) as {
        error?: string;
        inviteUrl?: string;
      };
      if (!response.ok) throw new Error(result.error ?? 'Unable to create invitation.');
      if (!result.inviteUrl) throw new Error('Invitation was created without a setup link.');
      setInviteUrl(new URL(result.inviteUrl, window.location.origin).toString());
      setMessage('Invitation created. Share the link only with the invited person.');
      setEmail('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to create invitation.');
    } finally {
      setPendingId('');
    }
  }

  async function updateUser(
    userId: string,
    update: { name?: string; email?: string; active?: boolean }
  ) {
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/platform/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update account.');
      setEditingId('');
      setMessage('Account updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update account.');
    } finally {
      setPendingId('');
    }
  }

  async function updateMembership(userId: string, membershipId: string, nextRole: BusinessRole) {
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        `/api/platform/users/${encodeURIComponent(userId)}/memberships/${encodeURIComponent(membershipId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: nextRole }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update membership.');
      setMessage('Membership role updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update membership.');
      router.refresh();
    } finally {
      setPendingId('');
    }
  }

  async function removeMembership(userId: string, membershipId: string) {
    if (!window.confirm('Remove this account from the business?')) return;
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        `/api/platform/users/${encodeURIComponent(userId)}/memberships/${encodeURIComponent(membershipId)}`,
        { method: 'DELETE' }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to remove membership.');
      setMessage('Business membership removed.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to remove membership.');
    } finally {
      setPendingId('');
    }
  }

  async function revokeInvitation(invitationId: string) {
    if (!window.confirm('Revoke this pending invitation?')) return;
    setPendingId(invitationId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        `/api/platform/invitations/${encodeURIComponent(invitationId)}`,
        { method: 'POST' }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to revoke invitation.');
      setMessage('Invitation revoked.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to revoke invitation.');
    } finally {
      setPendingId('');
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-base font-semibold text-stone-900">Invite an account</h2>
        <p className="mt-1 text-sm text-stone-600">
          The invitee creates their own password from the single-use invitation link.
        </p>
        {businesses.length === 0 ? (
          <p className="mt-4 text-sm text-stone-600">Create a business before inviting members.</p>
        ) : (
          <form onSubmit={createInvitation} className="mt-4 grid gap-3 sm:grid-cols-4">
            <label className="text-sm font-medium text-stone-700">
              Business
              <select
                required
                value={businessId}
                onChange={(event) => setBusinessId(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3"
              >
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>{business.nameEn}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-stone-700">
              Email
              <input
                required
                type="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Business role
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as BusinessRole)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3"
              >
                <option value="OWNER">Owner</option>
                <option value="MANAGER">Manager</option>
                <option value="STAFF">Staff</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={pendingId === 'invite' || !businessId}
              className="min-h-10 self-end rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {pendingId === 'invite' ? 'Creating…' : 'Create invitation'}
            </button>
          </form>
        )}
        {inviteUrl && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-sm font-medium text-amber-950">Private invitation link</p>
            <a href={inviteUrl} className="mt-1 block break-all text-sm text-amber-900 underline">
              {inviteUrl}
            </a>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-5 py-4">
          <h2 className="text-base font-semibold text-stone-900">Invitations</h2>
        </div>
        {invitations.length === 0 ? (
          <p className="px-5 py-6 text-sm text-stone-600">No invitations.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-stone-900">{invitation.email}</p>
                  <p className="text-xs text-stone-600">
                    {invitation.business.nameEn} · {invitation.role} · {invitation.status}
                    {' · Expires '}
                    {new Date(invitation.expiresAt).toLocaleString()}
                  </p>
                </div>
                {invitation.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={pendingId === invitation.id}
                    onClick={() => void revokeInvitation(invitation.id)}
                    className="min-h-9 rounded-lg border border-rose-200 px-3 text-sm text-rose-700 disabled:opacity-60"
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-5 py-4">
          <h2 className="text-base font-semibold text-stone-900">Managed accounts</h2>
          <p className="mt-1 text-sm text-stone-600">
            Platform Admin accounts are excluded. Email changes revoke sessions and require
            re-verification; deactivation preserves account and audit history.
          </p>
        </div>
        {users.length === 0 ? (
          <p className="px-5 py-8 text-sm text-stone-600">No managed accounts yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {users.map((user) => {
              const isPending = pendingId === user.id;
              return (
                <li key={user.id} className="space-y-3 px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      {editingId === user.id ? (
                        <form
                          className="flex flex-wrap gap-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void updateUser(user.id, { name: editName, email: editEmail });
                          }}
                        >
                          <input
                            required
                            minLength={2}
                            maxLength={120}
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            aria-label={`Name for ${user.email}`}
                            className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm"
                          />
                          <input
                            required
                            type="email"
                            maxLength={254}
                            value={editEmail}
                            onChange={(event) => setEditEmail(event.target.value)}
                            aria-label={`Email for ${user.name}`}
                            className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm"
                          />
                          <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-lg bg-stone-900 px-3 text-sm font-medium text-white disabled:opacity-60"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId('')}
                            className="rounded-lg border border-stone-300 px-3 text-sm"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <p className="font-medium text-stone-900">{user.name}</p>
                          <p className="text-sm text-stone-600">{user.email}</p>
                        </>
                      )}
                      <p className="mt-1 text-xs text-stone-500">
                        {user.disabledAt ? 'Deactivated' : 'Active'}
                        {' · '}
                        {user.emailVerified ? 'Email verified' : 'Email not verified'}
                        {user.createdBy ? ` · Created by ${user.createdBy.name}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {editingId !== user.id && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            setEditingId(user.id);
                            setEditName(user.name);
                            setEditEmail(user.email);
                          }}
                          className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm"
                        >
                          Edit account
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (
                            !user.disabledAt &&
                            !window.confirm('Deactivate this account and revoke its sessions?')
                          ) {
                            return;
                          }
                          void updateUser(user.id, { active: Boolean(user.disabledAt) });
                        }}
                        className={`min-h-9 rounded-lg border px-3 text-sm ${
                          user.disabledAt
                            ? 'border-emerald-200 text-emerald-800'
                            : 'border-rose-200 text-rose-700'
                        }`}
                      >
                        {user.disabledAt ? 'Reactivate' : 'Deactivate'}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {user.memberships.length === 0 ? (
                      <span className="text-xs text-stone-500">No business memberships</span>
                    ) : user.memberships.map((membership) => (
                      <div
                        key={membership.id}
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs text-stone-700"
                      >
                        <span>{membership.business.nameEn}</span>
                        <select
                          aria-label={`Role for ${user.email} in ${membership.business.nameEn}`}
                          value={membership.role}
                          disabled={isPending}
                          onChange={(event) => {
                            void updateMembership(
                              user.id,
                              membership.id,
                              event.target.value as BusinessRole
                            );
                          }}
                          className="rounded border border-stone-300 bg-white px-1.5 py-1"
                        >
                          <option value="OWNER">Owner</option>
                          <option value="MANAGER">Manager</option>
                          <option value="STAFF">Staff</option>
                        </select>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => void removeMembership(user.id, membership.id)}
                          className="font-medium text-rose-700 underline disabled:opacity-60"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {message && <p className="text-sm text-emerald-700" aria-live="polite">{message}</p>}
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
    </div>
  );
}
