import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { PlatformUserManagement } from '@/components/platform/platform-user-management';

const businesses = [
  { id: 'cafe-id', nameEn: 'Addis Cafe', businessType: 'Cafe' },
  { id: 'hotel-id', nameEn: 'Bole Hotel', businessType: 'Hotel' },
];

const users = [
  {
    id: 'cafe-user',
    name: 'Cafe User',
    email: 'cafe@example.test',
    emailVerified: true,
    disabledAt: null,
    deletedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    createdBy: null,
    memberships: [{
      id: 'cafe-membership',
      role: 'STAFF' as const,
      business: businesses[0],
    }],
  },
  {
    id: 'hotel-user',
    name: 'Hotel User',
    email: 'hotel@example.test',
    emailVerified: true,
    disabledAt: new Date().toISOString(),
    deletedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    createdBy: null,
    memberships: [{
      id: 'hotel-membership',
      role: 'MANAGER' as const,
      business: businesses[1],
    }],
  },
];

describe('PlatformUserManagement', () => {
  beforeEach(() => {
    refreshMock.mockReset();
    vi.restoreAllMocks();
  });

  it('filters users by the category of their business memberships', async () => {
    const user = userEvent.setup();
    render(<PlatformUserManagement users={users} businesses={businesses} />);

    await user.selectOptions(
      screen.getByLabelText(/Filter by business category/i),
      'Cafe'
    );

    expect(screen.getByText('Cafe User')).toBeInTheDocument();
    expect(screen.queryByText('Hotel User')).not.toBeInTheDocument();
  });

  it('requires accessible confirmation before reactivating a deactivated account', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<PlatformUserManagement users={users} businesses={businesses} />);

    await user.click(screen.getByRole('button', { name: 'Reactivate' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      "Reactivate Hotel User's account?"
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('continues a confirmed action and announces success', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal('fetch', fetch);
    render(<PlatformUserManagement users={users} businesses={businesses} />);

    await user.click(screen.getByRole('button', { name: 'Reactivate' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Reactivate' }));

    expect(fetch).toHaveBeenCalledWith(
      '/api/platform/users/hotel-user',
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Account updated.');
  });
});
