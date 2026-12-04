import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { slugSchema } from '@/modules/admin/schemas';
import {
  publicFeedbackSubmissionSchema,
} from '@/modules/feedback/schemas';
import { checkPublicFeedbackRateLimit } from '@/modules/feedback/rate-limit';
import { submitPublicFeedback } from '@/modules/feedback/service';

export const dynamic = 'force-dynamic';

const MAX_REQUEST_BYTES = 8192;

class RequestBodyTooLargeError extends Error {}

interface PublicFeedbackRouteProps {
  params: Promise<{ slug: string }>;
}

async function readJsonBody(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    throw new RequestBodyTooLargeError();
  }

  if (!request.body) {
    throw new SyntaxError('Missing request body.');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalLength += value.byteLength;
      if (totalLength > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new RequestBodyTooLargeError();
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bodyBytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(new TextDecoder().decode(bodyBytes)) as unknown;
}

function getClientAddress(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (realIp || forwardedIp || 'unknown').slice(0, 128);
}

export async function POST(request: Request, { params }: PublicFeedbackRouteProps) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json(
        { error: { code: 'UNTRUSTED_ORIGIN', message: 'Request origin is not allowed.' } },
        { status: 403 }
      );
    }
    throw error;
  }

  const { slug: rawSlug } = await params;
  const parsedSlug = slugSchema.safeParse(rawSlug);
  if (!parsedSlug.success) {
    return NextResponse.json(
      { error: { code: 'MENU_NOT_AVAILABLE', message: 'This menu is not available.' } },
      { status: 404 }
    );
  }

  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return NextResponse.json(
      { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send feedback as JSON.' } },
      { status: 415 }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        { error: { code: 'REQUEST_TOO_LARGE', message: 'Feedback request is too large.' } },
        { status: 413 }
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: { code: 'INVALID_JSON', message: 'Feedback request is not valid JSON.' } },
        { status: 400 }
      );
    }
    console.error('Failed to read public feedback request body.', error);
    return NextResponse.json(
      { error: { code: 'REQUEST_UNAVAILABLE', message: 'Unable to process this request.' } },
      { status: 500 }
    );
  }

  const parsedBody = publicFeedbackSubmissionSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_FEEDBACK',
          message: parsedBody.error.issues[0]?.message ?? 'Please check your feedback and try again.',
        },
      },
      { status: 400 }
    );
  }

  if (parsedBody.data.website?.trim()) {
    return NextResponse.json(
      { error: { code: 'INVALID_FEEDBACK', message: 'Please submit a valid feedback message.' } },
      { status: 400 }
    );
  }

  const rateLimit = checkPublicFeedbackRateLimit(parsedSlug.data, getClientAddress(request));
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many submissions. Please wait before sending more feedback.',
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const result = await submitPublicFeedback(parsedSlug.data, parsedBody.data);
    if (result === 'unavailable') {
      return NextResponse.json(
        { error: { code: 'MENU_NOT_AVAILABLE', message: 'This menu is not available.' } },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { data: { accepted: true } },
      { status: result === 'created' ? 201 : 200 }
    );
  } catch (error) {
    console.error('Failed to store public feedback.', error);
    return NextResponse.json(
      { error: { code: 'FEEDBACK_UNAVAILABLE', message: 'Unable to submit feedback right now.' } },
      { status: 500 }
    );
  }
}
