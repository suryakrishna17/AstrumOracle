import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import type { BirthInput, OracleReadingRequest } from '../shared/types.js';
import {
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
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/chart', (req, res) => {
    const result = resolveChartPayload(req.body as BirthInput);
    res.status(result.status).json(result.body);
  });

  app.post('/api/oracle', async (req, res) => {
    const result = await resolveOraclePayload(req.body as OracleReadingRequest);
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
  const distPath = existsSync(cwdDist)
    ? cwdDist
    : existsSync(cfAssetsDist)
      ? cfAssetsDist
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
