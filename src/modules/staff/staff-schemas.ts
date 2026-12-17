import { z } from 'zod';

export const createBusinessAccountSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: z.enum(['STAFF', 'MANAGER']),
}).strict();

export const changeMembershipRoleSchema = z.object({
  role: z.enum(['STAFF', 'MANAGER', 'OWNER']),
}).strict();

export const updateMembershipSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(120),
}).strict();

export type CreateBusinessAccountInput = z.infer<typeof createBusinessAccountSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
