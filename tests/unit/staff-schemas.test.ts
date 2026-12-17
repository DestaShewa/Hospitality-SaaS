import { describe, expect, it } from 'vitest';
import {
  changeMembershipRoleSchema,
  createBusinessAccountSchema,
} from '@/modules/staff/staff-schemas';

describe('Team account schemas', () => {
  it('validates owner-created accounts with a normalized email and supported role', () => {
    expect(createBusinessAccountSchema.parse({
      name: '  Staff Member ',
      email: ' STAFF@Example.COM ',
      password: 'secure-password',
      role: 'STAFF',
    })).toEqual({
      name: 'Staff Member',
      email: 'staff@example.com',
      password: 'secure-password',
      role: 'STAFF',
    });
    expect(createBusinessAccountSchema.safeParse({
      name: 'Staff Member',
      email: 'staff@example.com',
      password: 'short',
      role: 'OWNER',
    }).success).toBe(false);
  });

  it('accepts only existing business roles for membership changes', () => {
    expect(changeMembershipRoleSchema.parse({ role: 'MANAGER' })).toEqual({ role: 'MANAGER' });
    expect(changeMembershipRoleSchema.safeParse({ role: 'ADMIN' }).success).toBe(false);
  });
});
