import { describe, expect, it } from 'vitest';
import { changePasswordSchema } from '@/modules/auth/password-schemas';

describe('Password change validation', () => {
  const valid = {
    currentPassword: 'ExistingPass123!',
    newPassword: 'NewStrongPass456!',
    confirmPassword: 'NewStrongPass456!',
  };

  it('accepts a new matching password within Better Auth bounds', () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects mismatched, reused, too-short, or unexpected password fields', () => {
    expect(
      changePasswordSchema.safeParse({ ...valid, confirmPassword: 'OtherPass456!' }).success
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ ...valid, newPassword: valid.currentPassword, confirmPassword: valid.currentPassword }).success
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ ...valid, newPassword: 'short', confirmPassword: 'short' }).success
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ ...valid, userId: 'target-user' }).success
    ).toBe(false);
  });
});
