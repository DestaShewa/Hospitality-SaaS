import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { registerInvitedUserSchema } from '@/modules/staff/staff-schemas';
import {
  InvitationInvalidError,
  StaffConflictError,
  registerInvitedUser,
} from '@/modules/staff/staff-service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }
  const parsed = registerInvitedUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid account details.' },
      { status: 400 }
    );
  }

  try {
    const { token } = await params;
    const result = await registerInvitedUser(token, parsed.data);
    return NextResponse.json({
      success: true,
      email: result.email,
      businessId: result.businessId,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof InvitationInvalidError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof StaffConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to register invited user.', error);
    return NextResponse.json({ error: 'Unable to complete account setup.' }, { status: 500 });
  }
}
