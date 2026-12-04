import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { slugSchema } from '@/modules/admin/schemas';
import type { PublicFeedbackSubmission } from './schemas';
import { isBusinessPubliclyEligible } from '@/modules/subscriptions/access-control';

export type PublicFeedbackResult = 'created' | 'duplicate' | 'unavailable';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export async function submitPublicFeedback(
  rawSlug: string,
  input: PublicFeedbackSubmission
): Promise<PublicFeedbackResult> {
  const parsedSlug = slugSchema.safeParse(rawSlug);
  if (!parsedSlug.success) {
    return 'unavailable';
  }

  const prisma = getPrismaClient();
  const business = await prisma.business.findFirst({
    where: { slug: parsedSlug.data, status: 'ACTIVE' },
    select: { id: true },
  });

  if (!business) {
    return 'unavailable';
  }
  if (!(await isBusinessPubliclyEligible(business.id))) {
    return 'unavailable';
  }

  try {
    await prisma.feedback.create({
      data: {
        businessId: business.id,
        rating: input.rating ?? null,
        message: input.message,
        locale: input.locale ?? null,
        submissionKey: input.submissionKey,
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return 'duplicate';
    }
    throw error;
  }

  return 'created';
}
