import { calculateNatalChart } from '../shared/astrologyEngine.js';
import {
  CITY_PRESETS,
  resolveTimezoneOffsetHours,
  type CityPreset,
} from '../shared/cities.js';
import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import { calculateDailyMuhurta, calculatePanchang } from '../shared/vedicEngine.js';
import {
  createOracleSseStream,
  resolveProvider,
  runOracleReading,
  type AiEnvConfig,
} from './ai.js';

export interface ApiResult {
  status: number;
  body: unknown;
}

export function isValidBirthInput(input: BirthInput): string | null {
  if (!input?.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Invalid birth date (expected YYYY-MM-DD).';
  }
  if (!input?.time || !/^\d{2}:\d{2}$/.test(input.time)) {
    return 'Invalid birth time (expected HH:MM).';
  }
  if (
    typeof input.latitude !== 'number' ||
    Number.isNaN(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90
  ) {
    return 'Latitude must be between -90 and 90.';
  }
  if (
    typeof input.longitude !== 'number' ||
    Number.isNaN(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    return 'Longitude must be between -180 and 180.';
  }
  return null;
}

export function getHealthPayload(env?: AiEnvConfig) {
  const { geminiKey, openaiKey, runtimeEnv } = resolveProvider(undefined, env);
  return {
    ok: true,
    configuredProviders: {
      gemini: Boolean(geminiKey),
      openaiCompatible: Boolean(openaiKey || runtimeEnv.AI_BASE_URL),
      workersAi: Boolean(runtimeEnv.AI),
    },
  };
}

export async function resolveGeocodeQuery(
  rawQuery: string,
  date = '2000-01-01',
  time = '12:00',
): Promise<{ results: CityPreset[]; source: 'presets' | 'open-meteo' }> {
  const q = rawQuery.trim();
  if (q.length < 2) {
    return { results: CITY_PRESETS.slice(0, 10), source: 'presets' };
  }

  const qLower = q.toLowerCase();
  const localMatches: CityPreset[] = CITY_PRESETS.filter(
    (c) =>
      c.name.toLowerCase().includes(qLower) ||
      c.country.toLowerCase().includes(qLower) ||
      (c.admin1 && c.admin1.toLowerCase().includes(qLower)),
  ).map((c) => ({
    ...c,
    timezoneOffsetHours: c.timezone
      ? resolveTimezoneOffsetHours(c.timezone, date, time)
      : c.timezoneOffsetHours,
  }));

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
    const apiRes = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (apiRes.ok) {
      const data = (await apiRes.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
          timezone?: string;
        }>;
      };
      if (data.results && data.results.length > 0) {
        const remote: CityPreset[] = data.results.map((r) => ({
          name: r.name,
          admin1: r.admin1,
          country: r.country ?? '',
          latitude: Number(r.latitude.toFixed(4)),
          longitude: Number(r.longitude.toFixed(4)),
          timezone: r.timezone,
          timezoneOffsetHours: r.timezone
            ? resolveTimezoneOffsetHours(r.timezone, date, time)
            : Number((r.longitude / 15).toFixed(1)),
        }));
        return { results: remote, source: 'open-meteo' };
      }
    }
  } catch {
    // Fall back cleanly to local city presets when offline
  }

  return { results: localMatches, source: 'presets' };
}

export function resolvePanchangQuery(
  dateStr?: string | null,
  tzStr?: string | null,
  latStr?: string | null,
  lonStr?: string | null,
): ApiResult {
  const dateParam = dateStr ? new Date(dateStr) : new Date();
  const tzParam = tzStr !== undefined && tzStr !== null ? Number(tzStr) : 5.5;
  const lat = latStr !== undefined && latStr !== null ? Number(latStr) : 28.6139;
  const lon = lonStr !== undefined && lonStr !== null ? Number(lonStr) : 77.209;
  if (
    Number.isNaN(dateParam.getTime()) ||
    Number.isNaN(tzParam) ||
    Number.isNaN(lat) ||
    Number.isNaN(lon)
  ) {
    return { status: 400, body: { error: 'Invalid date, coordinates, or timezone offset.' } };
  }
  return {
    status: 200,
    body: {
      ...calculatePanchang(dateParam, tzParam),
      muhurta: calculateDailyMuhurta(dateParam, lat, lon, tzParam),
    },
  };
}

export { createOracleSseStream };

export function resolveChartPayload(input: BirthInput): ApiResult {
  const validationError = isValidBirthInput(input);
  if (validationError) {
    return { status: 400, body: { error: validationError } };
  }
  try {
    return { status: 200, body: calculateNatalChart(input) };
  } catch (err) {
    return {
      status: 400,
      body: { error: err instanceof Error ? err.message : 'Unable to compute chart.' },
    };
  }
}

export async function resolveOraclePayload(
  body: OracleReadingRequest,
  env?: AiEnvConfig,
): Promise<ApiResult> {
  if (!body?.mode || !body?.tradition) {
    return { status: 400, body: { error: 'Missing mode or tradition in oracle request.' } };
  }
  try {
    const result = await runOracleReading(body, env);
    return { status: 200, body: result };
  } catch (err) {
    return {
      status: 500,
      body: { error: err instanceof Error ? err.message : 'Oracle generation failed.' },
    };
  }
}
