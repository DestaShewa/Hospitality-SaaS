import { describe, expect, it } from 'vitest';
import { createInvitationSchema, changeMembershipRoleSchema } from '@/modules/staff/staff-schemas';

describe('Staff invitation schemas', () => {
  it('normalizes valid invite emails and roles', () => {
    expect(createInvitationSchema.parse({
      email: '  STAFF@Example.COM ',
      role: 'STAFF',
    })).toEqual({ email: 'staff@example.com', role: 'STAFF' });
  });

  it('rejects invalid email, role, and extra fields', () => {
    expect(createInvitationSchema.safeParse({ email: 'invalid', role: 'STAFF' }).success).toBe(false);
    expect(createInvitationSchema.safeParse({ email: 'staff@example.com', role: 'ADMIN' }).success).toBe(false);
    expect(createInvitationSchema.safeParse({
      email: 'staff@example.com',
      role: 'STAFF',
      isPlatformAdmin: true,
    }).success).toBe(false);
  });

  it('accepts only existing business roles for membership changes', () => {
    expect(changeMembershipRoleSchema.parse({ role: 'MANAGER' })).toEqual({ role: 'MANAGER' });
    expect(changeMembershipRoleSchema.safeParse({ role: 'ADMIN' }).success).toBe(false);
  });
});
