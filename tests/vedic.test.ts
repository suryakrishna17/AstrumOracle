import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateNatalChart } from '../shared/astrologyEngine.ts';
import {
  computeCosmicPulse,
  deduceAspectMeaning,
  deduceAshtakavargaStory,
  deduceChartScenario,
  deduceDashaPrediction,
  deduceDivisionalStory,
  deduceGocharaRowMeaning,
  deduceMilanMeaning,
  deducePanchangAndMuhurtaMeaning,
  deducePlanetMeaning,
  deduceShadbalaMeaning,
  deduceUpcomingPeakPrediction,
} from '../shared/chartDeduction.ts';
import { resolveTimezoneOffsetHours } from '../shared/cities.ts';
import {
  buildForecastContext,
  calculateAshtakavarga,
  calculateAshtakootaMilan,
  calculateDailyMuhurta,
  calculateDivisionalChart,
  calculateGochara,
  calculateMonthlyCalendar,
  calculatePanchang,
  calculateShadbala,
  calculateVarshaphal,
  calculateVimshottariDasha,
  calculateYoginiDasha,
  detectVedicYogas,
  getSookshmaDashasForPratyantardasha,
  getTimeTestingCheckpoints,
} from '../shared/vedicEngine.ts';
import { runOracleReading } from '../server/ai.ts';

describe('Vedic Jyotish Engine', () => {
  const chartA = calculateNatalChart({
    name: 'Reference Chart A',
    date: '2005-12-17',
    time: '10:16',
    city: 'New Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    timezoneOffsetHours: 5.5,
  });

  const chartB = calculateNatalChart({
    name: 'Partner Chart',
    date: '2006-05-14',
    time: '14:30',
    city: 'Mumbai',
    latitude: 19.076,
    longitude: 72.8777,
    timezoneOffsetHours: 5.5,
  });

  it('computes 120-year Vimshottari Dasha & active Mahadasha/Antardasha', () => {
    const dasha = calculateVimshottariDasha(chartA, new Date('2026-12-06T00:00:00Z'));
    assert.equal(dasha.birthNakshatra, 'Ardra');
    assert.equal(dasha.birthNakshatraLord, 'Rahu');
    assert.equal(dasha.mahadashas.length, 9);
    assert.equal(dasha.currentAntardashas.length, 9);
    assert.equal(dasha.currentPratyantardashas.length, 9);
    assert.ok(dasha.currentPratyantardasha.lord.length > 0);
    assert.ok(dasha.balanceYearsAtBirth > 1 && dasha.balanceYearsAtBirth < 2);
    assert.equal(dasha.mahadashas[1].lord, 'Jupiter');
    // ~1.4y Rahu balance (2005-2007) -> 16y Jupiter (2007-2023) -> 2026 is Saturn Mahadasha
    assert.equal(dasha.currentMahadasha.lord, 'Saturn');
  });

  it('computes Placidus cusps, dignities, profection, Gochara, Yogas & 90-day transit peaks', () => {
    assert.equal(chartA.placidusCusps.length, 12);
    assert.ok(chartA.annualProfection.house >= 1 && chartA.annualProfection.house <= 12);
    assert.ok(Array.isArray(chartA.upcomingTransits));

    const gochara = calculateGochara(chartA, new Date('2026-12-06T00:00:00Z'));
    assert.equal(gochara.transits.length, 7);
    assert.ok(gochara.sadeSatiStatus.length > 0);

    const yogas = detectVedicYogas(chartA);
    assert.ok(Array.isArray(yogas));
  });

  it('computes D1, D9 Navamsa, and D10 Dashamsa divisional charts', () => {
    const d1 = calculateDivisionalChart(chartA, 'D1');
    const d9 = calculateDivisionalChart(chartA, 'D9');
    const d10 = calculateDivisionalChart(chartA, 'D10');

    assert.equal(d1.ascendantSignName, 'Capricorn');
    assert.equal(d9.placements.length, chartA.planets.length);
    assert.equal(d10.placements.length, chartA.planets.length);
    // 18.60° Capricorn in D9 (each Navamsa = 3.333°): 19.6 / 3.333 = 5 -> Gemini (index 2)
    assert.equal(d9.ascendantSignName, 'Gemini');
  });

  it('calculates Panchang and 36-point Ashtakoota Kundli Milan', async () => {
    const panchang = calculatePanchang(new Date('2026-12-06T06:00:00Z'), 5.5);
    assert.ok(panchang.tithiNumber >= 1 && panchang.tithiNumber <= 30);
    assert.ok(panchang.nakshatra.length > 0);
    assert.ok(panchang.yoga.length > 0);

    const milan = calculateAshtakootaMilan(chartA, chartB);
    assert.equal(milan.kootas.length, 8);
    assert.equal(milan.maxPoints, 36);
    assert.ok(milan.totalPoints >= 0 && milan.totalPoints <= 36);

    const aiRes = await runOracleReading({
      mode: 'milan',
      tradition: 'vedic',
      chart: chartA,
      partnerChart: chartB,
      milanResult: milan,
      aiConfig: { provider: 'local' },
    });
    assert.equal(aiRes.engine, 'local-celestial');
    assert.ok(aiRes.content.includes('Ashtakoota Score'));
  });

  it('builds Daily (Tara Bala) and 30-day Monthly forecasts', async () => {
    const dailyCtx = buildForecastContext(chartA, 'daily', new Date('2026-12-06T06:00:00Z'));
    assert.ok(dailyCtx.taraBala.number >= 1 && dailyCtx.taraBala.number <= 9);
    assert.equal(dailyCtx.startDate, dailyCtx.endDate);

    const dailyRes = await runOracleReading({
      mode: 'daily',
      tradition: 'vedic',
      chart: chartA,
      forecastContext: dailyCtx,
      aiConfig: { provider: 'local' },
    });
    assert.ok(dailyRes.content.includes('Daily Prediction'));
    assert.ok(dailyRes.content.includes('What to Expect Today'));
    assert.ok(dailyRes.content.includes('Best Move Today'));

    const monthlyCtx = buildForecastContext(chartA, 'monthly', new Date('2026-12-06T06:00:00Z'));
    assert.notEqual(monthlyCtx.startDate, monthlyCtx.endDate);
    const monthlyRes = await runOracleReading({
      mode: 'monthly',
      tradition: 'western',
      chart: chartA,
      forecastContext: monthlyCtx,
      aiConfig: { provider: 'local' },
    });
    assert.ok(monthlyRes.content.includes('30-Day Monthly Forecast'));
    assert.ok(monthlyRes.content.includes('Expected Events & Turning Points'));
  });

  it('matches AstroSage PDF benchmark (Mean Node, Ashtakavarga 337, Varshaphal 2026)', () => {
    const astroSageChart = calculateNatalChart({
      name: 'Reference Chart B',
      date: '1995-12-19',
      time: '19:45',
      city: 'Ballia',
      latitude: 28.2,
      longitude: 79.366667,
      timezoneOffsetHours: 5.5,
      nodeType: 'mean',
    });

    const rahu = astroSageChart.planets.find((p) => p.planet.includes('Rahu'))!;
    assert.equal(rahu.siderealSign, 'Virgo');
    assert.equal(rahu.nakshatra, 'Chitra');
    assert.equal(rahu.nakshatraPada, 2);

    const av = calculateAshtakavarga(astroSageChart);
    assert.deepEqual(
      av.sarvashtakavarga,
      [29, 33, 22, 28, 30, 34, 42, 26, 32, 16, 22, 23],
    );

    const vp = calculateVarshaphal(astroSageChart, 2026);
    assert.equal(vp.varshaLagnaSign, 'Gemini');
    assert.equal(vp.munthaSign, 'Aquarius');
    assert.equal(vp.munthaHouse, 9);

    // Reference Chart A AstroSage PDF benchmark (Page 16, 17, 55)
    const avA = calculateAshtakavarga(chartA);
    assert.deepEqual(
      avA.sarvashtakavarga,
      [33, 26, 24, 27, 30, 31, 31, 32, 18, 28, 27, 30],
    );
    const vpA = calculateVarshaphal(chartA, 2026);
    assert.equal(vpA.varshaLagnaSign, 'Gemini');
    assert.equal(vpA.munthaSign, 'Libra');
    assert.equal(vpA.munthaHouse, 5);

    assert.equal(resolveTimezoneOffsetHours('Asia/Kolkata', '1995-12-19', '19:45'), 5.5);
    assert.equal(resolveTimezoneOffsetHours('Asia/Kathmandu', '2000-01-01', '12:00'), 5.75);
    assert.equal(resolveTimezoneOffsetHours('America/New_York', '1995-07-15', '12:00'), -4);
    assert.equal(resolveTimezoneOffsetHours('America/New_York', '1995-01-15', '12:00'), -5);
  });

  it('produces plain-English scenario deductions for non-astrologers', () => {
    const western = deduceChartScenario(chartA, 'western');
    const vedic = deduceChartScenario(chartA, 'vedic');
    assert.ok(western.headline.length > 20);
    assert.equal(western.bigThree.length, 3);
    assert.ok(vedic.currentScenario.summary.includes('chapter'));
    assert.ok(deducePlanetMeaning(chartA.planets[0], 'vedic').includes('House 12'));

    const d9 = calculateDivisionalChart(chartA, 'D9');
    assert.ok(deduceDivisionalStory(chartA, d9).includes('Navamsa (D9)'));
    const av = calculateAshtakavarga(chartA);
    assert.ok(deduceAshtakavargaStory(chartA, av).includes('Strongest life support'));
    assert.ok(!western.headline.includes('a independent'));
  });

  it('computes Drik Panchang Muhurta, Shadbala, 30-day Calendar & Time-Testing checkpoints', () => {
    const muhurta = calculateDailyMuhurta(
      new Date('2026-12-28T06:00:00Z'),
      28.6139,
      77.209,
      5.5,
    );
    assert.match(muhurta.sunrise, /^\d{2}:\d{2}$/);
    assert.match(muhurta.sunset, /^\d{2}:\d{2}$/);
    assert.equal(muhurta.choghadiyaDay.length, 8);
    assert.ok(muhurta.moonIlluminationPct >= 0 && muhurta.moonIlluminationPct <= 100);

    const shadbala = calculateShadbala(chartA);
    assert.equal(shadbala.length, 7);
    assert.ok(shadbala.every((s) => s.totalRupas > 0 && s.percentage > 0));

    const calendar = calculateMonthlyCalendar(chartA, new Date('2026-12-28T00:00:00Z'), 30);
    assert.equal(calendar.length, 30);
    assert.ok(calendar.every((d) => ['Golden', 'Balanced', 'Mindful'].includes(d.dayRating)));

    const checkpoints = getTimeTestingCheckpoints(chartA);
    assert.ok(checkpoints.length >= 2);
  });

  it('produces plain-English explanations & event predictions for Dasha, Panchang, Gochara, Shadbala, Milan & Aspects', () => {
    const dasha = calculateVimshottariDasha(chartA);
    const dashaPred = deduceDashaPrediction(
      chartA,
      dasha.currentMahadasha,
      dasha.currentAntardasha,
      dasha.currentPratyantardasha,
    );
    assert.ok(dashaPred.whatIsDasha.includes('Vimshottari Dasha'));
    assert.ok(dashaPred.headline.includes(dasha.currentMahadasha.lord));
    assert.equal(dashaPred.likelyEvents.length, 3);
    assert.ok(dashaPred.watchOut.length > 10 && dashaPred.bestMove.length > 10);

    const panchang = calculatePanchang(new Date('2026-12-28T06:00:00Z'), 5.5);
    const muhurta = calculateDailyMuhurta(
      new Date('2026-12-28T06:00:00Z'),
      28.6139,
      77.209,
      5.5,
    );
    const panchangMeaning = deducePanchangAndMuhurtaMeaning(panchang, muhurta);
    assert.ok(panchangMeaning.summary.includes(panchang.nakshatra));
    assert.ok(panchangMeaning.bestWindowTip.includes('Abhijit Muhurta'));
    assert.ok(panchangMeaning.avoidTip.includes('Rahu Kaal'));

    const gochara = calculateGochara(chartA);
    assert.ok(gochara.transits.every((g) => deduceGocharaRowMeaning(g).length > 20));

    const shadbala = calculateShadbala(chartA);
    assert.ok(deduceShadbalaMeaning(shadbala).includes('strongest planetary engines'));

    const partner = calculateNatalChart({
      name: 'Partner Chart',
      date: '2006-05-14',
      time: '14:20',
      city: 'Mumbai',
      latitude: 19.076,
      longitude: 72.8777,
      timezoneOffsetHours: 5.5,
    });
    const milan = calculateAshtakootaMilan(chartA, partner);
    assert.ok(deduceMilanMeaning(milan, chartA.input.name, 'Partner Chart').includes('/36 Gunas'));

    if (chartA.aspects.length > 0) {
      assert.ok(deduceAspectMeaning(chartA.aspects[0]).includes('orb'));
    }
    if (chartA.upcomingTransits.length > 0) {
      assert.ok(
        deduceUpcomingPeakPrediction(chartA.upcomingTransits[0], 'vedic').includes(
          chartA.upcomingTransits[0].peakDate,
        ),
      );
    }
  });

  it('computes Bhava Chalit cusps, KP/Raman ayanamsa, topocentric Moon parallax, Panchang end times & Mangal Parihara', () => {
    assert.equal(chartA.bhavaChalitCusps.length, 12);
    assert.ok(
      chartA.planets.every((p) => p.houseBhavaChalit >= 1 && p.houseBhavaChalit <= 12),
    );

    const chartKp = calculateNatalChart({ ...chartA.input, ayanamsaType: 'kp' });
    const chartRaman = calculateNatalChart({ ...chartA.input, ayanamsaType: 'raman' });
    assert.ok(chartKp.ayanamsa < chartA.ayanamsa);
    assert.ok(chartRaman.ayanamsa < chartKp.ayanamsa);

    const chartTopo = calculateNatalChart({ ...chartA.input, topocentricMoon: true });
    const moonGeo = chartA.planets.find((p) => p.planet === 'Moon')!;
    const moonTopo = chartTopo.planets.find((p) => p.planet === 'Moon')!;
    assert.notEqual(moonGeo.tropicalLongitude, moonTopo.tropicalLongitude);
    assert.ok(Math.abs(moonGeo.tropicalLongitude - moonTopo.tropicalLongitude) <= 1.2);

    const p = calculatePanchang(new Date('2026-12-28T06:00:00Z'), 5.5);
    assert.match(p.tithiEndsAt, /^(?:Next day )?\d{2}:\d{2}|Tomorrow$/);
    assert.match(p.nakshatraEndsAt, /^(?:Next day )?\d{2}:\d{2}|Tomorrow$/);
    assert.match(p.yogaEndsAt, /^(?:Next day )?\d{2}:\d{2}|Tomorrow$/);

    // Reference Chart A has Mars in Own Sign Aries in H4 -> Mangal Dosha Parihara cancelled
    const milan = calculateAshtakootaMilan(chartA, chartB);
    assert.equal(milan.mangalDoshaA.rawDosha, true);
    assert.equal(milan.mangalDoshaA.cancelled, true);
    assert.equal(milan.mangalDoshaA.hasDosha, false);

    // D4, D7, D12 divisional charts + 4th-level Sookshma Dasha + 36-year Yogini Dasha
    const d4 = calculateDivisionalChart(chartA, 'D4');
    const d7 = calculateDivisionalChart(chartA, 'D7');
    const d12 = calculateDivisionalChart(chartA, 'D12');
    assert.equal(d4.placements.length, chartA.planets.length);
    assert.equal(d7.placements.length, chartA.planets.length);
    assert.equal(d12.placements.length, chartA.planets.length);

    const vDash = calculateVimshottariDasha(chartA);
    const sookshma = getSookshmaDashasForPratyantardasha(vDash.currentPratyantardasha);
    assert.equal(sookshma.length, 9);

    const yogini = calculateYoginiDasha(chartA, new Date('2026-12-29T00:00:00Z'));
    assert.equal(yogini.sequence.length, 24);
    assert.ok(yogini.currentYogini.yogini.length > 0);
  });

  it('handles direct chart-aware chat Q&A requests cleanly', async () => {
    const res = await runOracleReading({
      mode: 'chat',
      tradition: 'vedic',
      chart: chartA,
      question: 'When will my career improve?',
      aiConfig: { provider: 'local' },
    });
    assert.equal(res.engine, 'local-celestial');
    assert.ok(res.content.includes('Career & Job'));
  });

  it('computes Cosmic Life Pulse gauges cleanly across career, love, money & focus', () => {
    const pulse = computeCosmicPulse(chartA, 'vedic', new Date('2026-12-29T06:00:00Z'));
    assert.equal(pulse.areas.length, 4);
    assert.ok(pulse.overallScore >= 38 && pulse.overallScore <= 98);
    assert.ok(pulse.areas.every((a) => a.score >= 38 && a.score <= 98 && a.insight.length > 15));
    assert.match(pulse.peakWindow, /^\d{2}:\d{2}–\d{2}:\d{2}$/);
    assert.ok(pulse.cosmicSignature.includes('Yogini'));
  });
});
