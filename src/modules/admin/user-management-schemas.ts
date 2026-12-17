import { z } from 'zod';
import { ownerPasswordSchema } from './schemas';

const accountNameSchema = z.string().trim().min(2).max(120);

export const createPlatformUserSchema = z.object({
  name: accountNameSchema,
  businessId: z.string().uuid(),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: ownerPasswordSchema,
  role: z.enum(['OWNER', 'MANAGER', 'STAFF']),
}).strict();

export const addPlatformUserMembershipSchema = z.object({
  businessId: z.string().uuid(),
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

export type CreatePlatformUserInput = z.infer<typeof createPlatformUserSchema>;
export type UpdatePlatformUserInput = z.infer<typeof updatePlatformUserSchema>;
