import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import {
  createOracleSseStream,
  getHealthPayload,
  resolveChartPayload,
  resolveGeocodeQuery,
  resolveOraclePayload,
  resolvePanchangQuery,
} from './apiCore.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json(getHealthPayload());
  });

  app.get('/api/geocode', async (req, res) => {
    const q = String(req.query.q ?? '');
    const date = String(req.query.date ?? '2000-01-01');
    const time = String(req.query.time ?? '12:00');
    const payload = await resolveGeocodeQuery(q, date, time);
    res.json(payload);
  });

  app.get('/api/panchang', (req, res) => {
    const result = resolvePanchangQuery(
      req.query.date ? String(req.query.date) : null,
      req.query.tz !== undefined ? String(req.query.tz) : null,
      req.query.lat !== undefined ? String(req.query.lat) : null,
      req.query.lon !== undefined ? String(req.query.lon) : null,
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/chart', (req, res) => {
    const result = resolveChartPayload(req.body as BirthInput);
    res.status(result.status).json(result.body);
  });

  app.post('/api/oracle', async (req, res) => {
    const body = req.body as OracleReadingRequest;
    if (body?.stream) {
      if (!body?.mode || !body?.tradition) {
        res.status(400).json({ error: 'Missing mode or tradition in oracle request.' });
        return;
      }
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      const stream = createOracleSseStream(body);
      const reader = stream.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          res.write(value);
        }
      } finally {
        res.end();
      }
      return;
    }
    const result = await resolveOraclePayload(body);
    res.status(result.status).json(result.body);
  });

  // Serve built frontend in production (either Vite dist/ or cf build output assets)
  const cwdDist = path.resolve(process.cwd(), 'dist');
  const cfAssetsDist = path.resolve(
    process.cwd(),
    '.cloudflare/output/v1/workers/default/assets',
  );
  const relativeDist = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../dist',
  );
  const distPath = existsSync(cfAssetsDist)
    ? cfAssetsDist
    : existsSync(cwdDist)
      ? cwdDist
      : relativeDist;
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
