import { z } from 'zod';

export const createInvitationSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254)
    .transform((value) => value.toLowerCase()),
  role: z.enum(['STAFF', 'MANAGER', 'OWNER']),
}).strict();

export const changeMembershipRoleSchema = z.object({
  role: z.enum(['STAFF', 'MANAGER', 'OWNER']),
}).strict();

export const updateMembershipSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(120),
}).strict();

export const registerInvitedUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
}).strict();

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
