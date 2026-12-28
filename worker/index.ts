import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import type { AiEnvConfig, WorkersAiBinding } from '../server/ai.js';
import {
  createOracleSseStream,
  getHealthPayload,
  resolveChartPayload,
  resolveGeocodeQuery,
  resolveOraclePayload,
  resolvePanchangQuery,
} from '../server/apiCore.js';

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

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    if (!pathname.startsWith('/api')) {
      return env.ASSETS.fetch(request);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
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

    try {
      if (pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse(getHealthPayload(aiEnv));
      }

      if (pathname === '/api/geocode' && request.method === 'GET') {
        const q = searchParams.get('q') ?? '';
        const date = searchParams.get('date') ?? '2000-01-01';
        const time = searchParams.get('time') ?? '12:00';
        const payload = await resolveGeocodeQuery(q, date, time);
        return jsonResponse(payload);
      }

      if (pathname === '/api/panchang' && request.method === 'GET') {
        const result = resolvePanchangQuery(
          searchParams.get('date'),
          searchParams.get('tz'),
          searchParams.get('lat'),
          searchParams.get('lon'),
        );
        return jsonResponse(result.body, result.status);
      }

      if (pathname === '/api/chart' && request.method === 'POST') {
        const body = await readJsonBody<BirthInput>(request);
        const result = resolveChartPayload(body);
        return jsonResponse(result.body, result.status);
      }

      if (pathname === '/api/oracle' && request.method === 'POST') {
        const body = await readJsonBody<OracleReadingRequest>(request);
        if (body?.stream) {
          if (!body?.mode || !body?.tradition) {
            return jsonResponse({ error: 'Missing mode or tradition in oracle request.' }, 400);
          }
          return new Response(createOracleSseStream(body, aiEnv), {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Access-Control-Allow-Origin': '*',
            },
          });
        }
        const result = await resolveOraclePayload(body, aiEnv);
        return jsonResponse(result.body, result.status);
      }

      return jsonResponse({ error: 'API route not found.' }, 404);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed.';
      console.error(
        JSON.stringify({
          message: 'api_error',
          path: pathname,
          error: msg,
        }),
      );
      return jsonResponse({ error: msg }, 400);
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>;
