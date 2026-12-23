import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { calculateNatalChart } from '../shared/astrologyEngine.js';
import {
  CITY_PRESETS,
  resolveTimezoneOffsetHours,
  type CityPreset,
} from '../shared/cities.js';
import { calculatePanchang } from '../shared/vedicEngine.js';
import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import { resolveProvider, runOracleReading } from './ai.js';

function isValidBirthInput(input: BirthInput): string | null {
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

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const { geminiKey, openaiKey } = resolveProvider();
    res.json({
      ok: true,
      configuredProviders: {
        gemini: Boolean(geminiKey),
        openaiCompatible: Boolean(openaiKey || process.env.AI_BASE_URL),
      },
    });
  });

  app.get('/api/geocode', async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const date = String(req.query.date ?? '2000-01-01');
    const time = String(req.query.time ?? '12:00');
    if (q.length < 2) {
      res.json({ results: CITY_PRESETS.slice(0, 10), source: 'presets' });
      return;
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
          res.json({ results: remote, source: 'open-meteo' });
          return;
        }
      }
    } catch {
      // Fall back cleanly to local city presets when offline
    }

    res.json({ results: localMatches, source: 'presets' });
  });

  app.get('/api/panchang', (req, res) => {
    const dateParam = req.query.date ? new Date(String(req.query.date)) : new Date();
    const tzParam = req.query.tz !== undefined ? Number(req.query.tz) : 5.5;
    if (Number.isNaN(dateParam.getTime()) || Number.isNaN(tzParam)) {
      res.status(400).json({ error: 'Invalid date or timezone offset.' });
      return;
    }
    res.json(calculatePanchang(dateParam, tzParam));
  });

  app.post('/api/chart', (req, res) => {
    const input = req.body as BirthInput;
    const validationError = isValidBirthInput(input);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    try {
      const chart = calculateNatalChart(input);
      res.json(chart);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to compute chart.',
      });
    }
  });

  app.post('/api/oracle', async (req, res) => {
    const body = req.body as OracleReadingRequest;
    if (!body?.mode || !body?.tradition) {
      res.status(400).json({ error: 'Missing mode or tradition in oracle request.' });
      return;
    }
    try {
      const result = await runOracleReading(body);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Oracle generation failed.',
      });
    }
  });

  // Serve built frontend in production
  const cwdDist = path.resolve(process.cwd(), 'dist');
  const relativeDist = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../dist',
  );
  const distPath = existsSync(cwdDist) ? cwdDist : relativeDist;
  if (existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}

const port = Number(process.env.PORT || 3001);
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const app = createApp();
  app.listen(port, () => {
    console.log(`Astrum Oracle API listening on http://localhost:${port}`);
  });
}
