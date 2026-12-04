import { z } from 'zod';

const accountNameSchema = z.string().trim().min(2).max(120);

export const platformUserInvitationSchema = z.object({
  businessId: z.string().uuid(),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  role: z.enum(['OWNER', 'MANAGER', 'STAFF']),
}).strict();

export const updatePlatformUserSchema = z.object({
  name: accountNameSchema.optional(),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()).optional(),
  active: z.boolean().optional(),
}).strict().refine(
  (input) =>
    input.name !== undefined ||
    input.email !== undefined ||
    input.active !== undefined,
  'Provide account details or a status to update.'
);

export type PlatformUserInvitationInput = z.infer<typeof platformUserInvitationSchema>;
export type UpdatePlatformUserInput = z.infer<typeof updatePlatformUserSchema>;
