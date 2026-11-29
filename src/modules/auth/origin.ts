export class ForbiddenOriginError extends Error {
  readonly statusCode = 403;

  constructor(message = 'Untrusted request origin') {
    super(message);
    this.name = 'ForbiddenOriginError';
  }
}

export interface OriginCheckInput {
  origin: string | null | undefined;
  referer: string | null | undefined;
  host: string | null | undefined;
  protocol?: string | null | undefined;
  allowedOrigins?: string[];
}

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isTrustedOrigin(input: OriginCheckInput): boolean {
  const candidateOrigin = normalizeOrigin(input.origin) ?? normalizeOrigin(input.referer);
  if (!candidateOrigin) {
    return false;
  }

  const allowed = new Set<string>();
  for (const configured of input.allowedOrigins ?? []) {
    const normalized = normalizeOrigin(configured);
    if (normalized) {
      allowed.add(normalized);
    }
  }

  if (input.host) {
    const proto = input.protocol === 'https' || input.protocol === 'http' ? input.protocol : null;
    if (proto) {
      const expectedFromHost = normalizeOrigin(`${proto}://${input.host}`);
      if (expectedFromHost) {
        allowed.add(expectedFromHost);
      }
    } else {
      const httpOrigin = normalizeOrigin(`http://${input.host}`);
      const httpsOrigin = normalizeOrigin(`https://${input.host}`);
      if (httpOrigin) {
        allowed.add(httpOrigin);
      }
      if (httpsOrigin) {
        allowed.add(httpsOrigin);
      }
    }
  }

  return allowed.has(candidateOrigin);
}

export function assertSameOriginRequest(request: Request, allowedOrigins: string[] = []): void {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const requestProtocol = (() => {
    if (forwardedProto === 'https' || forwardedProto === 'http') {
      return forwardedProto;
    }
    try {
      const url = new URL(request.url);
      return url.protocol.replace(':', '');
    } catch {
      return null;
    }
  })();

  const trusted = isTrustedOrigin({
    origin: request.headers.get('origin'),
    referer: request.headers.get('referer'),
    host,
    protocol: requestProtocol,
    allowedOrigins,
  });

  if (!trusted) {
    throw new ForbiddenOriginError();
  }
}
