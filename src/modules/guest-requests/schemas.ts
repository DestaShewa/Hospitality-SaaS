import { z } from 'zod';
import { slugSchema } from '@/modules/admin/schemas';

export const guestRequestSchema = z
  .object({
    menuSlug: slugSchema,
    submissionKey: z.string().uuid(),
    type: z.enum(['ORDER', 'ASSISTANCE']),
    guestName: z.string().trim().max(120).optional(),
    tableReference: z.string().trim().max(40).optional(),
    roomReference: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(1000).optional(),
    items: z
      .array(
        z
          .object({
            menuItemId: z.string().uuid(),
            quantity: z.number().int().min(1).max(20),
            selectedOptionIds: z.array(z.string().uuid()).max(40).default([]),
          })
          .strict()
      )
      .max(20)
      .default([]),
    website: z.string().max(500).optional(),
  })
  .strict()
  .superRefine((request, context) => {
    if (request.type === 'ORDER' && request.items.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Add at least one available menu item to place an order request.',
      });
    }

    if (request.type === 'ASSISTANCE' && request.items.length > 0) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Assistance requests cannot contain menu items.',
      });
    }

    if (new Set(request.items.map((item) => item.menuItemId)).size !== request.items.length) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Each menu item can only appear once in a request.',
      });
    }

    if (request.items.reduce((total, item) => total + item.quantity, 0) > 50) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'A request cannot contain more than 50 items.',
      });
    }

    for (const [index, item] of request.items.entries()) {
      if (new Set(item.selectedOptionIds).size !== item.selectedOptionIds.length) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'selectedOptionIds'],
          message: 'Duplicate menu options are not allowed.',
        });
      }
    }
  });

export type GuestRequestInput = z.infer<typeof guestRequestSchema>;

export const guestRequestStatusSchema = z
  .object({
    status: z.enum(['ACKNOWLEDGED', 'COMPLETED', 'CANCELLED']),
  })
  .strict();

export type GuestRequestStatusInput = z.infer<typeof guestRequestStatusSchema>;
