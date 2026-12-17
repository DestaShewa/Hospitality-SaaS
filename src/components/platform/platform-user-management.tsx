'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { PlatformNotice, usePlatformConfirmation } from './platform-feedback';

type BusinessRole = 'OWNER' | 'MANAGER' | 'STAFF';

interface PlatformUserManagementProps {
  users: Array<{
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    disabledAt: string | null;
    deletedAt: string | null;
    createdAt: string;
    createdBy: { id: string; name: string; email: string } | null;
    memberships: Array<{
      id: string;
      role: BusinessRole;
      business: { id: string; nameEn: string; businessType: string };
    }>;
  }>;
  businesses: Array<{ id: string; nameEn: string; businessType: string }>;
}

export function PlatformUserManagement({
  users,
  businesses,
}: PlatformUserManagementProps) {
  const router = useRouter();
  const { confirm, dialog } = usePlatformConfirmation();
  const [businessId, setBusinessId] = useState(businesses[0]?.id ?? '');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<BusinessRole>('STAFF');
  const [newMembershipBusinessId, setNewMembershipBusinessId] = useState(businesses[0]?.id ?? '');
  const [newMembershipRole, setNewMembershipRole] = useState<BusinessRole>('STAFF');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [editingId, setEditingId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [pendingId, setPendingId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const businessTypes = useMemo(
    () => [...new Map(
      businesses.map((business) => [
        business.businessType.trim().toLowerCase(),
        business.businessType.trim(),
      ])
    ).values()].sort(),
    [businesses]
  );
  const visibleUsers = users.filter((user) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'UNASSIGNED') return user.memberships.length === 0;
    return user.memberships.some(
      (membership) =>
        membership.business.businessType.trim().toLowerCase() ===
        categoryFilter.trim().toLowerCase()
    );
  });

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const business = businesses.find((candidate) => candidate.id === businessId);
    if (!business) {
      setError('Choose an available business before creating an account.');
      return;
    }
    if (
      !(await confirm({
        title: 'Create user account?',
        description: `Create ${name} (${email}) as ${role} for ${business.nameEn} (${business.businessType})?`,
        confirmLabel: 'Create account',
      }))
    ) return;

    setPendingId('create');
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/platform/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, name, email, password, role }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to create account.');
      setName('');
      setEmail('');
      setPassword('');
      setMessage('Account created and assigned to the business.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to create account.');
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
    if (
      !(await confirm({
        title: 'Change membership role?',
        description: `Change this business membership to ${nextRole}? This affects the user's access immediately.`,
        confirmLabel: 'Change role',
      }))
    ) {
      router.refresh();
      return;
    }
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

  async function addMembership(
    userId: string,
    userName: string,
    selectedBusinessId: string,
    selectedRole: BusinessRole
  ) {
    const business = businesses.find((candidate) => candidate.id === selectedBusinessId);
    if (!business) return;
    if (
      !(await confirm({
        title: 'Add business membership?',
        description: `Add ${userName} to ${business.nameEn} (${business.businessType}) as ${selectedRole}?`,
        confirmLabel: 'Add membership',
      }))
    ) return;
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        `/api/platform/users/${encodeURIComponent(userId)}/memberships`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId: selectedBusinessId, role: selectedRole }),
        }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to add membership.');
      setMessage('Business membership added.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to add membership.');
    } finally {
      setPendingId('');
    }
  }

  async function removeMembership(userId: string, membershipId: string) {
    if (
      !(await confirm({
        title: 'Remove business membership?',
        description: 'This removes the account from this business. The action cannot be undone.',
        confirmLabel: 'Remove membership',
        destructive: true,
      }))
    ) return;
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

  async function archiveUser(userId: string, userName: string) {
    if (
      !(await confirm({
        title: 'Archive account?',
        description: `Archive ${userName}'s account? They will lose access immediately. The account can be restored later.`,
        confirmLabel: 'Archive account',
        destructive: true,
      }))
    ) return;
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/platform/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to archive account.');
      setMessage('Account archived. You can restore it later.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to archive account.');
    } finally {
      setPendingId('');
    }
  }

  async function restoreUser(userId: string, userName: string) {
    if (
      !(await confirm({
        title: 'Restore archived account?',
        description: `Restore ${userName}'s account? It will remain deactivated until you reactivate it.`,
        confirmLabel: 'Restore account',
      }))
    ) return;
    setPendingId(userId);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        `/api/platform/users/${encodeURIComponent(userId)}/restore`,
        { method: 'POST' }
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to restore account.');
      setMessage('Account restored and remains deactivated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to restore account.');
    } finally {
      setPendingId('');
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-foreground">Create a user account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Create the account directly, set its initial password, and assign a business role.
        </p>
        {businesses.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Create an available business before adding user accounts.
          </p>
        ) : (
          <form onSubmit={createUser} className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium text-foreground">
              Full name
              <input
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
              />
            </label>
            <label className="text-sm font-medium text-foreground">
              Email
              <input
                required
                type="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
              />
            </label>
            <label className="text-sm font-medium text-foreground">
              Initial password
              <input
                required
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border px-3"
              />
            </label>
            <label className="text-sm font-medium text-foreground">
              Business
              <select
                required
                value={businessId}
                onChange={(event) => setBusinessId(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-card px-3"
              >
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.nameEn} · {business.businessType}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-foreground">
              Business role
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as BusinessRole)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-card px-3"
              >
                <option value="OWNER">Owner</option>
                <option value="MANAGER">Manager</option>
                <option value="STAFF">Staff</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={pendingId === 'create' || !businessId}
              className="min-h-10 self-end rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {pendingId === 'create' ? 'Creating…' : 'Create account'}
            </button>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Managed accounts</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Platform admins are excluded. Archived accounts retain their memberships and can be restored.
            </p>
          </div>
          <label className="text-sm font-medium text-foreground">
            Filter by business category
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="mt-1 min-h-9 w-full rounded-lg border border-border bg-card px-3 sm:min-w-56"
            >
              <option value="ALL">All categories</option>
              {businessTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              <option value="UNASSIGNED">Unassigned accounts</option>
            </select>
          </label>
        </div>
        {visibleUsers.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">No accounts in this category.</p>
        ) : (
          <ul className="divide-y divide-border">
            {visibleUsers.map((user) => {
              const isPending = pendingId === user.id;
              const availableBusinesses = businesses.filter((business) =>
                !user.memberships.some(
                  (membership) => membership.business.id === business.id
                )
              );
              const selectedBusinessId = availableBusinesses.some(
                (business) => business.id === newMembershipBusinessId
              )
                ? newMembershipBusinessId
                : availableBusinesses[0]?.id ?? '';
              return (
                <li key={user.id} className="space-y-3 px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      {editingId === user.id ? (
                        <form
                          className="flex flex-wrap gap-2"
                          onSubmit={async (event) => {
                            event.preventDefault();
                            if (
                              await confirm({
                                title: 'Save account changes?',
                                description: `Save the updated name and email address for ${user.name}?`,
                                confirmLabel: 'Save changes',
                              })
                            ) {
                              await updateUser(user.id, { name: editName, email: editEmail });
                            }
                          }}
                        >
                          <input
                            required
                            minLength={2}
                            maxLength={120}
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            aria-label={`Name for ${user.email}`}
                            className="min-h-9 rounded-lg border border-border px-3 text-sm"
                          />
                          <input
                            required
                            type="email"
                            maxLength={254}
                            value={editEmail}
                            onChange={(event) => setEditEmail(event.target.value)}
                            aria-label={`Email for ${user.name}`}
                            className="min-h-9 rounded-lg border border-border px-3 text-sm"
                          />
                          <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId('')}
                            className="rounded-lg border border-border px-3 text-sm"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <p className="font-medium text-foreground">{user.name}</p>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                        </>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {user.deletedAt ? 'Archived' : user.disabledAt ? 'Deactivated' : 'Active'}
                        {' · '}
                        {user.emailVerified ? 'Email verified' : 'Email not verified'}
                        {user.createdBy ? ` · Created by ${user.createdBy.name}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {user.deletedAt ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => void restoreUser(user.id, user.name)}
                          className="min-h-9 rounded-lg border border-emerald-500/30 px-3 text-sm text-emerald-800 dark:text-emerald-300 disabled:opacity-60"
                        >
                          Restore account
                        </button>
                      ) : (
                        <>
                          {editingId !== user.id && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                setEditingId(user.id);
                                setEditName(user.name);
                                setEditEmail(user.email);
                              }}
                              className="min-h-9 rounded-lg border border-border px-3 text-sm"
                            >
                              Edit account
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              const willActivate = Boolean(user.disabledAt);
                              const details = willActivate
                                ? `Reactivate ${user.name}'s account?`
                                : `Deactivate ${user.name}'s account and revoke existing sessions?`;
                              void confirm({
                                title: willActivate ? 'Reactivate account?' : 'Deactivate account?',
                                description: details,
                                confirmLabel: willActivate ? 'Reactivate' : 'Deactivate',
                                destructive: !willActivate,
                              }).then((confirmed) => {
                                if (confirmed) void updateUser(user.id, { active: willActivate });
                              });
                            }}
                            className={`min-h-9 rounded-lg border px-3 text-sm ${
                              user.disabledAt
                                ? 'border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                                : 'border-destructive/30 text-destructive'
                            }`}
                          >
                            {user.disabledAt ? 'Reactivate' : 'Deactivate'}
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => void archiveUser(user.id, user.name)}
                            className="min-h-9 rounded-lg border border-destructive/30 px-3 text-sm text-destructive disabled:opacity-60"
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {user.memberships.length === 0 ? (
                      <span className="text-xs text-muted-foreground">No business memberships</span>
                    ) : user.memberships.map((membership) => (
                      <div
                        key={membership.id}
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground"
                      >
                        <span>
                          {membership.business.nameEn} · {membership.business.businessType}
                        </span>
                        <select
                          aria-label={`Role for ${user.email} in ${membership.business.nameEn}`}
                          value={membership.role}
                          disabled={isPending || Boolean(user.deletedAt)}
                          onChange={(event) => {
                            void updateMembership(
                              user.id,
                              membership.id,
                              event.target.value as BusinessRole
                            );
                          }}
                          className="rounded border border-border bg-card px-1.5 py-1"
                        >
                          <option value="OWNER">Owner</option>
                          <option value="MANAGER">Manager</option>
                          <option value="STAFF">Staff</option>
                        </select>
                        {!user.deletedAt && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => void removeMembership(user.id, membership.id)}
                            className="font-medium text-destructive underline disabled:opacity-60"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {!user.deletedAt && availableBusinesses.length > 0 && (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void addMembership(
                          user.id,
                          user.name,
                          selectedBusinessId,
                          newMembershipRole
                        );
                      }}
                    >
                      <label className="text-xs font-medium text-muted-foreground">
                        Add business
                        <select
                          required
                          value={selectedBusinessId}
                          onChange={(event) => setNewMembershipBusinessId(event.target.value)}
                          className="mt-1 min-h-9 rounded-lg border border-border bg-card px-2"
                        >
                          {availableBusinesses.map((business) => (
                              <option key={business.id} value={business.id}>
                                {business.nameEn} · {business.businessType}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-muted-foreground">
                        Role
                        <select
                          value={newMembershipRole}
                          onChange={(event) =>
                            setNewMembershipRole(event.target.value as BusinessRole)
                          }
                          className="mt-1 min-h-9 rounded-lg border border-border bg-card px-2"
                        >
                          <option value="OWNER">Owner</option>
                          <option value="MANAGER">Manager</option>
                          <option value="STAFF">Staff</option>
                        </select>
                      </label>
                      <button
                        type="submit"
                        disabled={isPending || !newMembershipBusinessId}
                        className="min-h-9 rounded-lg border border-border px-3 text-xs font-medium disabled:opacity-60"
                      >
                        Add membership
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {message && <PlatformNotice kind="success">{message}</PlatformNotice>}
      {error && <PlatformNotice kind="error">{error}</PlatformNotice>}
      {dialog}
    </div>
  );
}
