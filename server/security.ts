const ALLOWED_STATIC_ORIGINS = new Set([
  'https://astrumoracle.sk17.workers.dev',
]);

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export const HTML_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

export function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || isLoopbackHostname(h)) return true;

  if (
    h === 'metadata.google.internal' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }

  // IPv4 literal checks (RFC1918, loopback, link-local / cloud metadata, CGNAT, 0.0.0.0/8)
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  // IPv6 ULA / link-local / unspecified
  if (h.includes(':')) {
    if (h === '::' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
      return true;
    }
  }

  return false;
}

/**
 * Validates user-supplied OpenAI-compatible AI base URLs to prevent SSRF against
 * cloud metadata endpoints, private networks, or non-HTTPS hosts.
 */
export function validateExternalAiBaseUrl(rawUrl: string, allowLocalhost = false): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid AI base URL.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('AI base URL must not contain embedded credentials.');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('AI base URL must not contain query parameters or fragments.');
  }

  const loopback = isLoopbackHostname(parsed.hostname);
  if (loopback) {
    if (!allowLocalhost) {
      throw new Error('Loopback AI base URLs are only permitted during local development.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Unsupported protocol for local AI base URL.');
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('External AI base URLs must use https://.');
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('Blocked private or internal AI base URL.');
  }

  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

export function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/\r?\n/g, ' ')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/gsk_[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-[A-Za-z0-9_-]{10,}/g, '[REDACTED_KEY]')
    .trim()
    .slice(0, 200);
}

export function isAllowedOrigin(requestOrigin: string | null, requestUrl: string): boolean {
  if (!requestOrigin) return true;
  try {
    const reqUrl = new URL(requestUrl);
    const originUrl = new URL(requestOrigin);
    if (originUrl.origin === reqUrl.origin) return true;
    if (ALLOWED_STATIC_ORIGINS.has(originUrl.origin)) return true;
    if (isLoopbackHostname(originUrl.hostname) && originUrl.protocol === 'http:') {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function resolveCorsHeaders(
  requestOrigin: string | null,
  requestUrl: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (requestOrigin && isAllowedOrigin(requestOrigin, requestUrl)) {
    headers['Access-Control-Allow-Origin'] = requestOrigin;
  }
  return headers;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  clientKey: string,
  maxRequests = 24,
  windowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
    if (rateBuckets.size > 500) rateBuckets.clear();
  }

  const key = clientKey || 'unknown';
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
