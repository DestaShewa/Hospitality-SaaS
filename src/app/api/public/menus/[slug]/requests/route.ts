import { NextResponse } from 'next/server';
import { RequestBodyTooLargeError, readLimitedJsonBody } from '@/lib/read-limited-json';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { slugSchema } from '@/modules/admin/schemas';
import { checkPublicGuestRequestRateLimit } from '@/modules/feedback/rate-limit';
import { guestRequestSchema } from '@/modules/guest-requests/schemas';
import {
  GuestRequestUnavailableError,
  GuestRequestValidationError,
  submitPublicGuestRequest,
} from '@/modules/guest-requests/service';

export const dynamic = 'force-dynamic';

const MAX_REQUEST_BYTES = 16_384;

interface PublicGuestRequestRouteProps {
  params: Promise<{ slug: string }>;
}

function getClientAddress(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (realIp || forwardedIp || 'unknown').slice(0, 128);
}

export async function POST(request: Request, { params }: PublicGuestRequestRouteProps) {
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
      { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send requests as JSON.' } },
      { status: 415 }
    );
  }

  let body: unknown;
  try {
    body = await readLimitedJsonBody(request, MAX_REQUEST_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        { error: { code: 'REQUEST_TOO_LARGE', message: 'This request is too large.' } },
        { status: 413 }
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: { code: 'INVALID_JSON', message: 'Request is not valid JSON.' } },
        { status: 400 }
      );
    }
    console.error('Failed to read public guest request body.', error);
    return NextResponse.json(
      { error: { code: 'REQUEST_UNAVAILABLE', message: 'Unable to process this request.' } },
      { status: 500 }
    );
  }

  const parsedBody = guestRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_REQUEST',
          message: parsedBody.error.issues[0]?.message ?? 'Please check your request and try again.',
        },
      },
      { status: 400 }
    );
  }

  if (parsedBody.data.website?.trim()) {
    return NextResponse.json(
      { error: { code: 'INVALID_REQUEST', message: 'Please submit a valid request.' } },
      { status: 400 }
    );
  }

  const rateLimit = checkPublicGuestRequestRateLimit(parsedSlug.data, getClientAddress(request));
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait before trying again.' } },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const result = await submitPublicGuestRequest(parsedSlug.data, parsedBody.data);
    return NextResponse.json(
      { data: { accepted: true, status: result.status } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof GuestRequestUnavailableError) {
      return NextResponse.json(
        { error: { code: 'MENU_NOT_AVAILABLE', message: 'This menu is not available.' } },
        { status: 404 }
      );
    }
    if (error instanceof GuestRequestValidationError) {
      return NextResponse.json(
        { error: { code: 'INVALID_REQUEST', message: error.message } },
        { status: 400 }
      );
    }
    console.error('Failed to store public guest request.', error);
    return NextResponse.json(
      { error: { code: 'REQUEST_UNAVAILABLE', message: 'Unable to submit your request right now.' } },
      { status: 500 }
    );
  }
}
