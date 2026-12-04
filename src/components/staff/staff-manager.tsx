'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Role = 'OWNER' | 'MANAGER' | 'STAFF';
type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';

interface StaffManagerProps {
  businessId: string;
  userRole: 'OWNER' | 'MANAGER';
  memberships: Array<{
    id: string;
    role: Role;
    displayName: string | null;
    createdAt: string;
    user: { id: string; name: string; email: string };
  }>;
  invitations: Array<{
    id: string;
    email: string;
    role: Role;
    status: InvitationStatus;
    expiresAt: string;
    acceptedAt: string | null;
    revokedAt: string | null;
    createdAt: string;
  }>;
}

export function StaffManager({
  businessId,
  userRole,
  memberships,
  invitations,
}: StaffManagerProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('STAFF');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [editingMemberId, setEditingMemberId] = useState('');
  const [memberDisplayName, setMemberDisplayName] = useState('');

  async function createInvitation(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    setError('');
    setInviteUrl('');

    try {
      const response = await fetch(`/api/dashboard/${encodeURIComponent(businessId)}/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role: inviteRole }),
      });
      const result = (await response.json()) as {
        error?: string;
        delivery?: { inviteUrl: string };
      };
      if (!response.ok) throw new Error(result.error ?? 'Unable to create invitation.');
      setEmail('');
      setMessage('Invitation created.');
      if (result.delivery?.inviteUrl) {
        setInviteUrl(new URL(result.delivery.inviteUrl, window.location.origin).toString());
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to create invitation.');
    } finally {
      setPending(false);
    }
  }

  async function revokeInvitation(invitationId: string) {
    setPending(true);
    setError('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/staff/invitations/${encodeURIComponent(invitationId)}`,
        { method: 'POST' }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to revoke invitation.');
      setMessage('Invitation revoked.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to revoke invitation.');
    } finally {
      setPending(false);
    }
  }

  async function changeRole(membershipId: string, role: Role) {
    setPending(true);
    setError('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/staff/${encodeURIComponent(membershipId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to change role.');
      setMessage('Membership role updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to change role.');
    } finally {
      setPending(false);
    }
  }

  async function saveDisplayName(membershipId: string) {
    setPending(true);
    setError('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/staff/${encodeURIComponent(membershipId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName: memberDisplayName }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update member.');
      setEditingMemberId('');
      setMessage('Business display name updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update member.');
    } finally {
      setPending(false);
    }
  }

  async function removeMember(membershipId: string) {
    if (!window.confirm('Remove this member from the business?')) return;
    setPending(true);
    setError('');
    try {
      const response = await fetch(
        `/api/dashboard/${encodeURIComponent(businessId)}/staff/${encodeURIComponent(membershipId)}`,
        { method: 'DELETE' }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to remove member.');
      setMessage('Member removed.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to remove member.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-stone-200">
        <CardHeader>
          <CardTitle>Invite team member</CardTitle>
          <CardDescription>
            Share the generated, single-use link only with the invited person.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createInvitation} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
            <label className="text-sm font-medium text-stone-700">
              Email
              <input
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Role
              <select
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as Role)}
                className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="STAFF">Staff</option>
                {userRole === 'OWNER' && <option value="MANAGER">Manager</option>}
              </select>
            </label>
            <button
              type="submit"
              disabled={pending}
              className="min-h-10 self-end rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Invite
            </button>
          </form>
          {inviteUrl && (
            <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">
              <p className="font-medium text-amber-900">Private invitation link</p>
              <a
                href={inviteUrl}
                className="mt-1 block break-all text-amber-800 underline"
              >
                {inviteUrl}
              </a>
            </div>
          )}
          {message && <p className="mt-3 text-sm text-emerald-700" aria-live="polite">{message}</p>}
          {error && <p className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
        </CardContent>
      </Card>

      <Card className="border-stone-200">
        <CardHeader>
          <CardTitle>Team members</CardTitle>
          <CardDescription>{memberships.length} active membership(s)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {memberships.length === 0 ? (
            <p className="text-sm text-stone-500">No team members.</p>
          ) : memberships.map((membership) => (
            <div key={membership.id} className="rounded-lg border border-stone-200 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  {editingMemberId === membership.id ? (
                    <form
                      className="flex flex-wrap gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveDisplayName(membership.id);
                      }}
                    >
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        aria-label={`Display name for ${membership.user.email}`}
                        value={memberDisplayName}
                        onChange={(event) => setMemberDisplayName(event.target.value)}
                        className="min-h-9 rounded-lg border border-stone-300 px-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={pending}
                        className="rounded-lg bg-stone-900 px-2 text-xs font-medium text-white disabled:opacity-60"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMemberId('')}
                        className="rounded-lg border border-stone-300 px-2 text-xs"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <p className="font-medium text-stone-900">
                      {membership.displayName ?? membership.user.name}
                    </p>
                  )}
                  <p className="text-sm text-stone-500">{membership.user.email}</p>
                  <p className="mt-1 text-xs text-stone-400">
                    Joined {new Date(membership.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {editingMemberId !== membership.id && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setEditingMemberId(membership.id);
                        setMemberDisplayName(membership.displayName ?? membership.user.name);
                      }}
                      className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm"
                    >
                      Edit display name
                    </button>
                  )}
                  {userRole === 'OWNER' && (
                    <select
                      value={membership.role}
                      disabled={pending}
                      onChange={(event) => changeRole(membership.id, event.target.value as Role)}
                      className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm"
                    >
                      <option value="STAFF">Staff</option>
                      <option value="MANAGER">Manager</option>
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => removeMember(membership.id)}
                    className="min-h-9 rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-700"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-stone-200">
        <CardHeader>
          <CardTitle>Invitations</CardTitle>
          <CardDescription>Pending invitations expire after seven days.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {invitations.length === 0 ? (
            <p className="text-sm text-stone-500">No invitations.</p>
          ) : invitations.map((invitation) => (
            <div key={invitation.id} className="flex flex-col gap-3 rounded-lg border border-stone-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-stone-900">{invitation.email}</p>
                <p className="text-xs text-stone-500">
                  {invitation.role} · {invitation.status} · expires {new Date(invitation.expiresAt).toLocaleString()}
                </p>
              </div>
              {invitation.status === 'PENDING' &&
                (userRole === 'OWNER' || invitation.role === 'STAFF') && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => revokeInvitation(invitation.id)}
                    className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm"
                  >
                    Revoke
                  </button>
                )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
