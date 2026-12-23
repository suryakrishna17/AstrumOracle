import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateNatalChart } from '../shared/astrologyEngine.ts';
import { TAROT_DECK } from '../shared/tarotDeck.ts';
import { runOracleReading } from '../server/ai.ts';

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
});
