import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateNatalChart, shortestAngleDiff } from '../shared/astrologyEngine.ts';
import { TAROT_DECK, drawTarotSpread } from '../shared/tarotDeck.ts';
import { findAstroTarotResonances, generateLocalOracleReading } from '../shared/synthesisEngine.ts';

describe('Astrum Oracle Core Engines', () => {
  it('computes accurate Western & Vedic natal chart for 17 Dec 2005 10:16 AM New Delhi', () => {
    const chart = calculateNatalChart(
      {
        name: 'Reference Chart A',
        date: '2005-12-17',
        time: '10:16',
        city: 'New Delhi',
        latitude: 28.6139,
        longitude: 77.209,
        timezoneOffsetHours: 5.5,
      },
      new Date('2026-12-06T12:00:00Z'),
    );

    const sun = chart.planets.find((p) => p.planet === 'Sun')!;
    const moon = chart.planets.find((p) => p.planet === 'Moon')!;
    const mercury = chart.planets.find((p) => p.planet === 'Mercury')!;
    const saturn = chart.planets.find((p) => p.planet === 'Saturn')!;

    assert.equal(sun.tropicalSign, 'Sagittarius');
    assert.ok(sun.tropicalDegree > 24 && sun.tropicalDegree < 27);
    assert.equal(sun.siderealSign, 'Sagittarius');

    assert.equal(moon.tropicalSign, 'Cancer');
    assert.equal(moon.siderealSign, 'Gemini');
    assert.equal(moon.nakshatra, 'Ardra');

    assert.equal(chart.ascendantSignWestern, 'Aquarius');
    assert.equal(chart.ascendantSignVedic, 'Capricorn');
    assert.equal(mercury.tropicalSign, 'Sagittarius');
    assert.equal(mercury.siderealSign, 'Scorpio');
    assert.equal(saturn.retrograde, true);
    assert.ok(chart.aspects.length > 0);
  });

  it('contains all 78 unique Tarot cards and draws unique spreads', () => {
    assert.equal(TAROT_DECK.length, 78);
    const ids = new Set(TAROT_DECK.map((c) => c.id));
    assert.equal(ids.size, 78);

    const celtic = drawTarotSpread('celtic-cross', true);
    assert.equal(celtic.length, 10);
    const drawnIds = new Set(celtic.map((d) => d.card.id));
    assert.equal(drawnIds.size, 10);
  });

  it('maps Tarot astrological correspondences to natal chart resonances', () => {
    const chart = calculateNatalChart({
      name: 'Reference Chart A',
      date: '2005-12-17',
      time: '10:16',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
    });

    const star = TAROT_DECK.find((c) => c.name === 'The Star')!;
    const temperance = TAROT_DECK.find((c) => c.name === 'Temperance')!;

    const resonances = findAstroTarotResonances(
      chart,
      [
        {
          card: star,
          positionIndex: 0,
          positionName: 'Anchor',
          positionMeaning: 'Core',
          reversed: false,
        },
        {
          card: temperance,
          positionIndex: 1,
          positionName: 'Horizon',
          positionMeaning: 'Future',
          reversed: false,
        },
      ],
      'western',
    );

    assert.ok(resonances.some((r) => r.includes('Aquarius Ascendant')));
    assert.ok(resonances.some((r) => r.includes('Sagittarius')));

    const fallback = generateLocalOracleReading({
      mode: 'synthesis',
      tradition: 'western',
      chart,
      cards: [
        {
          card: star,
          positionIndex: 0,
          positionName: 'Anchor',
          positionMeaning: 'Core',
          reversed: false,
        },
      ],
      question: 'What should I focus on?',
    });
    assert.ok(fallback.content.includes('The Star'));
    assert.equal(shortestAngleDiff(350, 10), 20);
  });
});
