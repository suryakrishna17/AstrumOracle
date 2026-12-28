import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import type { AiEnvConfig, WorkersAiBinding } from '../server/ai.js';
import {
  createOracleSseStream,
  getHealthPayload,
  resolveChartPayload,
  resolveGeocodeQuery,
  resolveOraclePayload,
  resolvePanchangQuery,
  validateAndSanitizeOracleRequest,
} from '../server/apiCore.js';
import {
  HTML_CSP,
  SECURITY_HEADERS,
  checkRateLimit,
  isAllowedOrigin,
  isLoopbackHostname,
  resolveCorsHeaders,
  sanitizeErrorMessage,
} from '../server/security.js';

const MAX_BODY_BYTES = 1024 * 1024;

function extractAiEnv(env: Cloudflare.Env): AiEnvConfig {
  const record: Record<string, unknown> = { ...env };
  const readStr = (key: string) =>
    typeof record[key] === 'string' ? record[key] : undefined;
  return {
    GEMINI_API_KEY: readStr('GEMINI_API_KEY'),
    GEMINI_MODEL: readStr('GEMINI_MODEL'),
    OPENAI_API_KEY: readStr('OPENAI_API_KEY'),
    AI_BASE_URL: readStr('AI_BASE_URL'),
    OPENAI_MODEL: readStr('OPENAI_MODEL'),
    WORKERS_AI_MODEL: readStr('WORKERS_AI_MODEL'),
    AI: env.AI as WorkersAiBinding | undefined,
  };
}

async function readJsonBody<T>(request: Request): Promise<T> {
  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > MAX_BODY_BYTES) {
    throw new Error('Request payload too large.');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new Error('Request payload too large.');
  }
  return JSON.parse(text) as T;
}

function jsonResponse(
  body: unknown,
  status = 200,
  corsHeaders: Record<string, string> = {},
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(body, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function withAssetSecurityHeaders(response: Response, url: URL): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
  if (url.protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  const contentType = headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    headers.set('Content-Security-Policy', HTML_CSP);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    if (!pathname.startsWith('/api')) {
      const assetRes = await env.ASSETS.fetch(request);
      return withAssetSecurityHeaders(assetRes, url);
    }

    const requestOrigin = request.headers.get('Origin');
    const corsHeaders = resolveCorsHeaders(requestOrigin, request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: isAllowedOrigin(requestOrigin, request.url) ? 204 : 403,
        headers: {
          ...SECURITY_HEADERS,
          ...corsHeaders,
        },
      });
    }

    console.log(
      JSON.stringify({
        message: 'api_request',
        method: request.method,
        path: pathname,
      }),
    );

    const aiEnv = extractAiEnv(env);
    const allowLocalBaseUrl = isLoopbackHostname(url.hostname);

    try {
      if (pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse(getHealthPayload(aiEnv), 200, corsHeaders);
      }

      if (pathname === '/api/geocode' && request.method === 'GET') {
        const q = searchParams.get('q') ?? '';
        const date = searchParams.get('date') ?? '2000-01-01';
        const time = searchParams.get('time') ?? '12:00';
        const payload = await resolveGeocodeQuery(q, date, time);
        return jsonResponse(payload, 200, corsHeaders);
      }

      if (pathname === '/api/panchang' && request.method === 'GET') {
        const result = resolvePanchangQuery(
          searchParams.get('date'),
          searchParams.get('tz'),
          searchParams.get('lat'),
          searchParams.get('lon'),
        );
        return jsonResponse(result.body, result.status, corsHeaders);
      }

      if (pathname === '/api/chart' && request.method === 'POST') {
        const body = await readJsonBody<BirthInput>(request);
        const result = resolveChartPayload(body);
        return jsonResponse(result.body, result.status, corsHeaders);
      }

      if (pathname === '/api/oracle' && request.method === 'POST') {
        if (!isAllowedOrigin(requestOrigin, request.url)) {
          return jsonResponse({ error: 'Cross-origin requests are not allowed.' }, 403, corsHeaders);
        }

        const clientIp = request.headers.get('CF-Connecting-IP') ?? 'edge-client';
        const limit = checkRateLimit(clientIp);
        if (!limit.allowed) {
          return jsonResponse(
            { error: 'Rate limit exceeded. Please wait a moment before requesting another reading.' },
            429,
            corsHeaders,
            { 'Retry-After': String(limit.retryAfterSec) },
          );
        }

        const body = await readJsonBody<OracleReadingRequest>(request);
        if (body?.stream) {
          const checked = validateAndSanitizeOracleRequest(body);
          if (checked.error || !checked.request) {
            return jsonResponse(
              { error: checked.error ?? 'Invalid oracle request.' },
              400,
              corsHeaders,
            );
          }
          return new Response(
            createOracleSseStream(checked.request, aiEnv, { allowLocalBaseUrl }),
            {
              headers: {
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache',
                ...SECURITY_HEADERS,
                ...corsHeaders,
              },
            },
          );
        }
        const result = await resolveOraclePayload(body, aiEnv, { allowLocalBaseUrl });
        return jsonResponse(result.body, result.status, corsHeaders);
      }

      return jsonResponse({ error: 'API route not found.' }, 404, corsHeaders);
    } catch (err) {
      const msg = sanitizeErrorMessage(
        err instanceof Error ? err.message : 'Request failed.',
      );
      console.error(
        JSON.stringify({
          message: 'api_error',
          path: pathname,
          error: msg,
        }),
      );
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>;
