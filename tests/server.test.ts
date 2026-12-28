import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateNatalChart } from '../shared/astrologyEngine.ts';
import { TAROT_DECK } from '../shared/tarotDeck.ts';
import { runOracleReading } from '../server/ai.ts';
import {
  getHealthPayload,
  resolveChartPayload,
  resolvePanchangQuery,
} from '../server/apiCore.ts';
import workerHandler from '../worker/index.ts';

describe('Astrum Oracle AI Service', () => {
  it('runs natal and astro-tarot synthesis readings via local celestial fallback', async () => {
    const chart = calculateNatalChart({
      name: 'Reference Chart A',
      date: '2005-12-17',
      time: '10:16',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
    });

    const natalRes = await runOracleReading({
      mode: 'natal',
      tradition: 'vedic',
      chart,
      aiConfig: { provider: 'local' },
    });
    assert.equal(natalRes.engine, 'local-celestial');
    assert.ok(natalRes.content.includes('Ardra'));

    const star = TAROT_DECK.find((c) => c.name === 'The Star')!;
    const synthRes = await runOracleReading({
      mode: 'synthesis',
      tradition: 'western',
      chart,
      spreadType: 'daily',
      cards: [
        {
          card: star,
          positionIndex: 0,
          positionName: 'Anchor Card',
          positionMeaning: 'Central energy active right now.',
          reversed: false,
        },
      ],
      question: 'How should I approach 2027?',
      aiConfig: { provider: 'local' },
    });

    assert.equal(synthRes.engine, 'local-celestial');
    assert.ok(synthRes.resonances && synthRes.resonances.length > 0);
    assert.ok(synthRes.content.includes('The Star'));
  });

  it('validates shared API core and Cloudflare Worker fetch handler', async () => {
    const health = getHealthPayload({});
    assert.equal(health.ok, true);

    const badChart = resolveChartPayload({
      name: 'Invalid',
      date: 'not-a-date',
      time: '10:16',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
    });
    assert.equal(badChart.status, 400);

    const panchang = resolvePanchangQuery('2026-12-27T00:00:00Z', '5.5');
    assert.equal(panchang.status, 200);

    let assetFetched = false;
    type WorkerEnvArg = Parameters<typeof workerHandler.fetch>[1];
    const mockAssets: WorkerEnvArg['ASSETS'] = {
      fetch: async () => {
        assetFetched = true;
        return new Response('<html></html>', { status: 200 });
      },
      connect: (() => {
        throw new Error('connect unused in test');
      }) as WorkerEnvArg['ASSETS']['connect'],
    };
    const mockAi = {
      run: async () => ({ response: 'Mock Cloudflare Workers AI Natal Insight.' }),
    } as unknown as WorkerEnvArg['AI'];
    const mockEnv: WorkerEnvArg = { ASSETS: mockAssets, AI: mockAi };

    const apiRes = await workerHandler.fetch(
      new Request('https://astrum.example/api/health'),
      mockEnv,
    );
    assert.equal(apiRes.status, 200);
    const json = (await apiRes.json()) as {
      ok: boolean;
      configuredProviders: { workersAi: boolean };
    };
    assert.equal(json.ok, true);
    assert.equal(json.configuredProviders.workersAi, true);

    const chartForWorker = calculateNatalChart({
      name: 'Edge Test',
      date: '2005-12-17',
      time: '10:16',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
    });
    const workersAiRes = await workerHandler.fetch(
      new Request('https://astrum.example/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'natal',
          tradition: 'western',
          chart: chartForWorker,
        }),
      }),
      mockEnv,
    );
    assert.equal(workersAiRes.status, 200);
    const workersAiBody = (await workersAiRes.json()) as { engine: string; content: string };
    assert.equal(workersAiBody.engine, 'cloudflare-workers-ai');
    assert.ok(workersAiBody.content.includes('Mock Cloudflare Workers AI'));

    const sseRes = await workerHandler.fetch(
      new Request('https://astrum.example/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'natal',
          tradition: 'western',
          chart: chartForWorker,
          stream: true,
        }),
      }),
      mockEnv,
    );
    assert.equal(sseRes.status, 200);
    assert.ok((sseRes.headers.get('content-type') || '').includes('text/event-stream'));
    const sseText = await sseRes.text();
    assert.ok(sseText.includes('event: meta'));
    assert.ok(sseText.includes('event: delta'));

    const notFoundApi = await workerHandler.fetch(
      new Request('https://astrum.example/api/unknown'),
      mockEnv,
    );
    assert.equal(notFoundApi.status, 404);

    const assetRes = await workerHandler.fetch(
      new Request('https://astrum.example/'),
      mockEnv,
    );
    assert.equal(assetRes.status, 200);
    assert.equal(assetFetched, true);
  });
});
