import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from '@/components/auth/login-form';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const signInEmailMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock('@/modules/auth/client', () => ({
  signIn: {
    email: (payload: { email: string; password: string }) => signInEmailMock(payload),
  },
}));

describe('LoginForm', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    signInEmailMock.mockReset();
  });

  it('validates invalid email and short password before submitting', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/Password/i), 'short');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Password must be at least 8 characters/i)).toBeInTheDocument();
    expect(signInEmailMock).not.toHaveBeenCalled();
  });

  it('shows a generic error message when authentication fails', async () => {
    const user = userEvent.setup();
    signInEmailMock.mockResolvedValue({
      data: null,
      error: { status: 401, message: 'Invalid email or password' },
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email address/i), 'Owner@Bistro.ET');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPassword123');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(signInEmailMock).toHaveBeenCalledWith({
        email: 'owner@bistro.et',
        password: 'WrongPassword123',
      });
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('shows loading state and redirects to /dashboard on successful sign-in', async () => {
    const user = userEvent.setup();
    let resolveLogin: (value: { data: { user: { id: string } }; error: null }) => void =
      () => {};

    signInEmailMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        })
    );

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email address/i), 'owner@bistro.et');
    await user.type(screen.getByLabelText(/Password/i), 'ValidPassword123!');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(screen.getByRole('button', { name: /Signing in.../i })).toBeDisabled();

    resolveLogin({ data: { user: { id: 'user-1' } }, error: null });

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/dashboard');
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it('does not render public signup or password-reset links', () => {
    render(<LoginForm />);

    expect(screen.queryByRole('link', { name: /sign up|register|forgot/i })).not.toBeInTheDocument();
  });
});
