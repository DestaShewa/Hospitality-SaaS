import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

import { CreateBusinessForm } from '@/components/platform/create-business-form';

describe('CreateBusinessForm', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    vi.restoreAllMocks();
  });

  it('auto-generates slug from business name and validates required fields client-side', async () => {
    const user = userEvent.setup();
    render(<CreateBusinessForm />);

    const nameInput = screen.getByLabelText(/Business Name \(English\)/i);
    const slugInput = screen.getByLabelText(/URL Slug/i);

    await user.type(nameInput, 'Tomoca Bole');
    await user.type(screen.getByLabelText(/Business Category/i), 'Cafe');
    expect(slugInput).toHaveValue('tomoca-bole');

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText(/Owner email is required/i)).toBeVisible();
    expect(await screen.findByText(/Owner full name is required/i)).toBeVisible();
    expect(
      await screen.findByText(/Initial password is required for a new owner account/i)
    ).toBeVisible();
  });

  it('checks existing owner email and hides password input when existing account is found', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          exists: true,
          owner: {
            id: 'user-existing',
            name: 'Hanna Bekele',
            email: 'hanna@cafe.et',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          business: { id: 'biz-new-123' },
          owner: {
            id: 'user-existing',
            name: 'Hanna Bekele',
            email: 'hanna@cafe.et',
            createdNewAccount: false,
          },
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(<CreateBusinessForm />);

    await user.type(screen.getByLabelText(/Business Name \(English\)/i), 'Bole Roasters');
    await user.type(screen.getByLabelText(/Business Category/i), 'Cafe');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(screen.getByLabelText(/Owner Email Address/i), 'hanna@cafe.et');
    await user.click(screen.getByRole('button', { name: /Check Account/i }));

    expect(
      await screen.findByText(/Existing user found: Hanna Bekele \(hanna@cafe.et\)/i)
    ).toBeVisible();
    expect(screen.queryByLabelText(/Initial Owner Password/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: /Review business setup/i })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Create Business & Assign Owner/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(pushMock).toHaveBeenCalledWith('/platform/businesses/biz-new-123?created=1');
      expect(refreshMock).toHaveBeenCalled();
    });
  }, 15000);

  it('submits new owner onboarding and surfaces server conflict error on duplicate slug', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: 'A business with this slug already exists.',
        fieldErrors: {
          slug: 'A business with this slug already exists.',
        },
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<CreateBusinessForm />);

    await user.type(screen.getByLabelText(/Business Name \(English\)/i), 'Existing Cafe');
    await user.type(screen.getByLabelText(/Business Category/i), 'Cafe');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(screen.getByLabelText(/Owner Email Address/i), 'owner@existing.et');
    await user.type(screen.getByLabelText(/Owner Full Name/i), 'Abel Tesfaye');
    await user.type(screen.getByLabelText(/Initial Owner Password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: /Create Business & Assign Owner/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /A business with this slug already exists/i
    );
    expect(pushMock).not.toHaveBeenCalled();
  }, 15000);
});
