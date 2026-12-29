import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeNameVibration,
  calculateNumerologyProfile,
  reduceDigits,
} from '../shared/numerologyEngine.ts';
import { calculateNatalChart } from '../shared/astrologyEngine.ts';
import { runOracleReading } from '../server/ai.ts';

describe('Numerology Engine & Oracle', () => {
  it('computes accurate Driver (Mulank), Life Path (Bhagyank), Chaldean Name, Lo Shu Grid & Personal Year', () => {
    // 2005-12-17 -> Day 17 -> 1+7 = 8; Date sum 2+0+0+5+1+2+1+7 = 18 -> 9
    const refDate = new Date('2026-12-29T00:00:00Z');
    const profile = calculateNumerologyProfile(
      { name: 'Surya Krishna', date: '2005-12-17' },
      refDate,
    );

    assert.equal(profile.driverNumber, 8);
    assert.equal(profile.driverRuler, 'Saturn');
    assert.equal(profile.lifePathNumber, 9);
    assert.equal(profile.lifePathRuler, 'Mars');

    // Lo Shu digits for 17-12-2005: 1(x2), 2(x2), 5(x1), 7(x1)
    assert.equal(profile.loShuCounts[1], 2);
    assert.equal(profile.loShuCounts[2], 2);
    assert.equal(profile.loShuCounts[5], 1);
    assert.equal(profile.loShuCounts[7], 1);
    assert.equal(profile.loShuCounts[9], 0);

    // Personal Year 2026: month(3) + day(8) + year(2+0+2+6=10->1) = 12 -> 3
    assert.equal(profile.personalYear, 3);
    assert.equal(profile.monthByMonth.length, 12);
    assert.ok(profile.lifeGuidance.careerAndJob.length > 20);
    assert.ok(profile.lifeGuidance.loveAndRelationships.length > 20);
    assert.ok(profile.nameAnalysis.chaldeanCompound > 0);
  });

  it('preserves Master Numbers 11, 22, 33 and evaluates name vibration', () => {
    assert.equal(reduceDigits(29, true), 11);
    assert.equal(reduceDigits(29, false), 2);
    assert.equal(reduceDigits(22, true), 22);
    assert.equal(reduceDigits(33, true), 33);

    const nameRes = analyzeNameVibration('Astrum Oracle', 5, 6);
    assert.ok(nameRes.chaldeanRoot >= 1 && nameRes.chaldeanRoot <= 9);
    assert.ok(['Strong Harmony', 'Neutral', 'Needs Adjustment'].includes(nameRes.harmonyVerdict));
  });

  it('generates local numerology reading fallback cleanly', async () => {
    const chart = calculateNatalChart({
      name: 'Surya Krishna',
      date: '2005-12-17',
      time: '10:16',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
    });
    const res = await runOracleReading({
      mode: 'numerology',
      tradition: 'vedic',
      chart,
      aiConfig: { provider: 'local' },
    });
    assert.equal(res.engine, 'local-celestial');
    assert.ok(res.content.includes('Mulank'));
    assert.ok(res.content.includes('Bhagyank'));
    assert.ok(res.content.includes('Career & Job'));
  });
});
