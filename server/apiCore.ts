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
  type OracleExecutionOptions,
} from './ai.js';
import { sanitizeErrorMessage } from './security.js';

export interface ApiResult {
  status: number;
  body: unknown;
}

const VALID_MODES = new Set([
  'natal',
  'tarot',
  'synthesis',
  'milan',
  'daily',
  'monthly',
  'numerology',
  'chat',
]);
const VALID_TRADITIONS = new Set(['western', 'vedic']);

export function isValidBirthInput(input: BirthInput): string | null {
  if (!input?.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Invalid birth date (expected YYYY-MM-DD).';
  }
  const [y, m, d] = input.date.split('-').map(Number);
  if (y < 1800 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) {
    return 'Birth date values are out of range.';
  }
  if (!input?.time || !/^\d{2}:\d{2}$/.test(input.time)) {
    return 'Invalid birth time (expected HH:MM).';
  }
  const [hh, mm] = input.time.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return 'Birth time values are out of range.';
  }
  if (
    typeof input.latitude !== 'number' ||
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90
  ) {
    return 'Latitude must be between -90 and 90.';
  }
  if (
    typeof input.longitude !== 'number' ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    return 'Longitude must be between -180 and 180.';
  }
  if (
    input.timezoneOffsetHours !== undefined &&
    (typeof input.timezoneOffsetHours !== 'number' ||
      !Number.isFinite(input.timezoneOffsetHours) ||
      input.timezoneOffsetHours < -12 ||
      input.timezoneOffsetHours > 14)
  ) {
    return 'Timezone offset must be between -12 and +14.';
  }
  return null;
}

export function validateAndSanitizeOracleRequest(
  raw: OracleReadingRequest,
): { error?: string; request?: OracleReadingRequest } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Invalid oracle request payload.' };
  }
  if (!VALID_MODES.has(raw.mode)) {
    return { error: 'Invalid reading mode.' };
  }
  if (!VALID_TRADITIONS.has(raw.tradition)) {
    return { error: 'Invalid astrology tradition.' };
  }
  if (raw.chart?.input) {
    const chartErr = isValidBirthInput(raw.chart.input);
    if (chartErr) return { error: `Chart input error: ${chartErr}` };
  }
  if (raw.partnerChart?.input) {
    const partnerErr = isValidBirthInput(raw.partnerChart.input);
    if (partnerErr) return { error: `Partner chart input error: ${partnerErr}` };
  }

  const sanitizedHistory = Array.isArray(raw.history)
    ? raw.history
        .filter(
          (item): item is { role: 'user' | 'assistant'; content: string } =>
            Boolean(item) &&
            (item.role === 'user' || item.role === 'assistant') &&
            typeof item.content === 'string' &&
            item.content.trim().length > 0,
        )
        .slice(-10)
        .map((item) => ({
          role: item.role,
          content: item.content.slice(0, 2000),
        }))
    : undefined;

  const sanitizedCards = Array.isArray(raw.cards) ? raw.cards.slice(0, 12) : undefined;
  const sanitizedQuestion =
    typeof raw.question === 'string' ? raw.question.slice(0, 1000) : undefined;

  return {
    request: {
      ...raw,
      question: sanitizedQuestion,
      history: sanitizedHistory,
      cards: sanitizedCards,
      aiConfig: raw.aiConfig
        ? {
            provider: raw.aiConfig.provider,
            apiKey:
              typeof raw.aiConfig.apiKey === 'string'
                ? raw.aiConfig.apiKey.slice(0, 300)
                : undefined,
            baseUrl:
              typeof raw.aiConfig.baseUrl === 'string'
                ? raw.aiConfig.baseUrl.slice(0, 300)
                : undefined,
            model:
              typeof raw.aiConfig.model === 'string'
                ? raw.aiConfig.model.slice(0, 120)
                : undefined,
          }
        : undefined,
    },
  };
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
  const q = rawQuery.trim().slice(0, 100);
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '2000-01-01';
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : '12:00';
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
      ? resolveTimezoneOffsetHours(c.timezone, safeDate, safeTime)
      : c.timezoneOffsetHours,
  }));

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
    const apiRes = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      redirect: 'error',
    });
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
            ? resolveTimezoneOffsetHours(r.timezone, safeDate, safeTime)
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
    !Number.isFinite(tzParam) ||
    tzParam < -12 ||
    tzParam > 14 ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180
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
  options?: OracleExecutionOptions,
): Promise<ApiResult> {
  const checked = validateAndSanitizeOracleRequest(body);
  if (checked.error || !checked.request) {
    return { status: 400, body: { error: checked.error ?? 'Invalid oracle request.' } };
  }
  try {
    const result = await runOracleReading(checked.request, env, options);
    return { status: 200, body: result };
  } catch (err) {
    const safeMsg = sanitizeErrorMessage(
      err instanceof Error ? err.message : 'Oracle generation failed.',
    );
    return {
      status: 500,
      body: { error: safeMsg },
    };
  }
}
