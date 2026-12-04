import { z } from 'zod';

export const subscriptionPlanSchema = z.enum(['PILOT', 'STANDARD', 'PREMIUM']);
export const subscriptionStatusSchema = z.enum([
  'TRIAL',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'EXPIRED',
]);

export const updateSubscriptionSchema = z
  .object({
    planName: subscriptionPlanSchema,
    status: subscriptionStatusSchema,
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(1000).transform((value) => (value === '' ? null : value)).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const start = new Date(value.startsAt);
    const end = value.endsAt ? new Date(value.endsAt) : null;
    if (end && end <= start) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'Subscription end date must be after the start date.',
      });
    }
  });

export const setBusinessStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
    reason: z.string().trim().max(500).transform((value) => (value === '' ? null : value)).nullable().optional(),
  })
  .strict();
