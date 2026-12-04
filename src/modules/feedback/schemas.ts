import { z } from 'zod';

export const MAX_FEEDBACK_MESSAGE_LENGTH = 1000;

export const publicFeedbackSubmissionSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Please enter a feedback message.')
      .max(
        MAX_FEEDBACK_MESSAGE_LENGTH,
        `Feedback must be ${MAX_FEEDBACK_MESSAGE_LENGTH} characters or fewer.`
      ),
    rating: z.number().int().min(1).max(5).optional(),
    locale: z.enum(['EN', 'AM']).optional(),
    submissionKey: z.string().uuid(),
    website: z.string().max(500).optional(),
  })
  .strict();

export type PublicFeedbackSubmission = z.infer<typeof publicFeedbackSubmissionSchema>;

export const updateFeedbackStatusSchema = z
  .object({
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
  })
  .strict();

export type UpdateFeedbackStatusInput = z.infer<typeof updateFeedbackStatusSchema>;
