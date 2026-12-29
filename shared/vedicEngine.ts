import {
  Body,
  Ecliptic,
  EclipticGeoMoon,
  GeoVector,
  Illumination,
  MakeTime,
  MoonPhase,
  Observer,
  SearchRiseSet,
  SunPosition,
} from 'astronomy-engine';
import {
  NAKSHATRAS,
  TROPICAL_SIGNS,
  VEDIC_SIGN_NAMES,
  birthInputToUtcDate,
  calculateAscendantAndMC,
  calculateLahiriAyanamsa,
  calculateUpcomingTransits,
  getNakshatraInfo,
  normalizeDeg,
  shortestAngleDiff,
} from './astrologyEngine.js';
import type {
  AshtakavargaTable,
  AshtakootaItem,
  ChoghadiyaSlot,
  DailyMuhurtaSummary,
  DashaPeriod,
  DivisionalChart,
  DivisionalPlacement,
  ForecastContext,
  GocharaTransit,
  KundliMilanResult,
  MonthlyCalendarDay,
  NatalChart,
  PanchangInfo,
  ShadbalaItem,
  TimeTestingCheckpoint,
  VarshaphalResult,
  VedicYoga,
  VimshottariSummary,
  YoginiDashaPeriod,
  YoginiSummary,
} from './types.js';

const DASHA_SEQUENCE: Array<{ lord: string; years: number }> = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

// 365.25 Julian year aligns directly with AstroSage / Parashari Vimshottari Dasha dates
const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000;

function toYmd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function buildSubDashaPeriods(
  parent: DashaPeriod,
  targetMs: number,
  decimals: number,
): DashaPeriod[] {
  const startIdx = DASHA_SEQUENCE.findIndex((d) => d.lord === parent.lord);
  const startMs = new Date(`${parent.startDate}T00:00:00Z`).getTime();
  const totalMs = new Date(`${parent.endDate}T00:00:00Z`).getTime() - startMs;

  let cursor = startMs;
  const result: DashaPeriod[] = [];

  for (let i = 0; i < 9; i++) {
    const seq = DASHA_SEQUENCE[(startIdx + i) % 9];
    const subYears = (parent.years * seq.years) / 120;
    const subMs = totalMs * (seq.years / 120);
    const end = cursor + subMs;
    result.push({
      lord: seq.lord,
      startDate: toYmd(cursor),
      endDate: toYmd(end),
      years: Number(subYears.toFixed(decimals)),
      isCurrent: targetMs >= cursor && targetMs < end,
    });
    cursor = end;
  }

  return result;
}

export function getAntardashasForMahadasha(
  mahadasha: DashaPeriod,
  targetMs: number = Date.now(),
): DashaPeriod[] {
  return buildSubDashaPeriods(mahadasha, targetMs, 2);
}

export function getPratyantardashasForAntardasha(
  antardasha: DashaPeriod,
  targetMs: number = Date.now(),
): DashaPeriod[] {
  return buildSubDashaPeriods(antardasha, targetMs, 3);
}

export function getSookshmaDashasForPratyantardasha(
  pratyantardasha: DashaPeriod,
  targetMs: number = Date.now(),
): DashaPeriod[] {
  return buildSubDashaPeriods(pratyantardasha, targetMs, 4);
}

const YOGINI_SEQUENCE: Array<{ yogini: string; lord: string; years: number; theme: string }> = [
  { yogini: 'Mangala', lord: 'Moon', years: 1, theme: 'Fresh emotional harmony, home peace, and gentle momentum.' },
  { yogini: 'Pingala', lord: 'Sun', years: 2, theme: 'Higher energy, ambition, leadership tests, and visibility.' },
  { yogini: 'Dhanya', lord: 'Jupiter', years: 3, theme: 'Prosperity, mentorship, auspicious growth, and learning wins.' },
  { yogini: 'Bhramari', lord: 'Mars', years: 4, theme: 'Restless travel, bold pivots, and high drive needing steady pacing.' },
  { yogini: 'Bhadrika', lord: 'Mercury', years: 5, theme: 'Career growth, sharp communication, networking, and steady gains.' },
  { yogini: 'Ulka', lord: 'Saturn', years: 6, theme: 'Hard work, structural responsibilities, and careful obstacle clearing.' },
  { yogini: 'Siddha', lord: 'Venus', years: 7, theme: 'Success, creative ease, relationship warmth, and goal fulfillment.' },
  { yogini: 'Sankata', lord: 'Rahu', years: 8, theme: 'Major breakthroughs or sudden changes demanding grounded choices.' },
];

/**
 * Computes the 36-year classical BPHS Yogini Dasha cycle from the Moon's Nakshatra.
 */
export function calculateYoginiDasha(
  chart: NatalChart,
  targetDate: Date = new Date(),
): YoginiSummary {
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const nakSize = 360 / 27;
  const nakIdx = Math.min(26, Math.floor(moon.siderealLongitude / nakSize));
  const remainingFraction = 1 - (moon.siderealLongitude - nakIdx * nakSize) / nakSize;

  const startIdx = (nakIdx + 3) % 8;
  const birthMs = new Date(chart.utcIso).getTime();
  const targetMs = targetDate.getTime();

  let cursor = birthMs;
  const sequence: YoginiDashaPeriod[] = [];
  // Generate 3 cycles (108 years) covering full lifespan
  for (let i = 0; i < 24; i++) {
    const item = YOGINI_SEQUENCE[(startIdx + i) % 8];
    const years = i === 0 ? item.years * remainingFraction : item.years;
    const end = cursor + years * MS_PER_YEAR;
    sequence.push({
      yogini: item.yogini,
      lord: item.lord,
      startDate: toYmd(cursor),
      endDate: toYmd(end),
      years: Number(years.toFixed(2)),
      isCurrent: targetMs >= cursor && targetMs < end,
      theme: item.theme,
    });
    cursor = end;
  }

  const currentYogini = sequence.find((y) => y.isCurrent) ?? sequence[0];
  return { currentYogini, sequence };
}

/**
 * Computes the 120-year Vimshottari Mahadasha, Antardasha & Pratyantardasha timeline
 * from the exact sidereal longitude of the natal Moon.
 */
export function calculateVimshottariDasha(
  chart: NatalChart,
  targetDate: Date = new Date(),
): VimshottariSummary {
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const nakSize = 360 / 27;
  const nakIdx = Math.min(26, Math.floor(moon.siderealLongitude / nakSize));
  const nak = NAKSHATRAS[nakIdx];

  const elapsedFraction = (moon.siderealLongitude - nakIdx * nakSize) / nakSize;
  const remainingFraction = 1 - elapsedFraction;

  const startSeqIdx = DASHA_SEQUENCE.findIndex((d) => d.lord === nak.lord);
  const firstLord = DASHA_SEQUENCE[startSeqIdx];
  const balanceYears = firstLord.years * remainingFraction;

  const birthMs = new Date(chart.utcIso).getTime();
  const targetMs = targetDate.getTime();

  let cursor = birthMs;
  const mahadashas: DashaPeriod[] = [];

  for (let i = 0; i < 9; i++) {
    const seq = DASHA_SEQUENCE[(startSeqIdx + i) % 9];
    const durYears = i === 0 ? balanceYears : seq.years;
    const end = cursor + durYears * MS_PER_YEAR;
    mahadashas.push({
      lord: seq.lord,
      startDate: toYmd(cursor),
      endDate: toYmd(end),
      years: Number(durYears.toFixed(2)),
      isCurrent: targetMs >= cursor && targetMs < end,
    });
    cursor = end;
  }

  const currentMahadasha =
    mahadashas.find((m) => m.isCurrent) ?? mahadashas[mahadashas.length - 1];

  // For Antardasha proportioning, use the canonical full Mahadasha window
  // (ending at currentMahadasha.endDate) when on the birth balance Mahadasha.
  const fullMahaYears =
    DASHA_SEQUENCE.find((d) => d.lord === currentMahadasha.lord)?.years ??
    currentMahadasha.years;
  const mahaEndMs = new Date(`${currentMahadasha.endDate}T00:00:00Z`).getTime();
  const canonicalStartMs = mahaEndMs - fullMahaYears * MS_PER_YEAR;
  const canonicalMaha: DashaPeriod = {
    ...currentMahadasha,
    startDate: toYmd(canonicalStartMs),
    years: fullMahaYears,
  };

  const currentAntardashas = getAntardashasForMahadasha(canonicalMaha, targetMs);
  const currentAntardasha =
    currentAntardashas.find((a) => a.isCurrent) ??
    currentAntardashas[currentAntardashas.length - 1];

  const currentPratyantardashas = getPratyantardashasForAntardasha(
    currentAntardasha,
    targetMs,
  );
  const currentPratyantardasha =
    currentPratyantardashas.find((p) => p.isCurrent) ??
    currentPratyantardashas[currentPratyantardashas.length - 1];

  return {
    birthNakshatra: nak.name,
    birthNakshatraLord: nak.lord,
    balanceYearsAtBirth: Number(balanceYears.toFixed(2)),
    currentMahadasha,
    currentAntardasha,
    currentPratyantardasha,
    mahadashas,
    currentAntardashas,
    currentPratyantardashas,
  };
}

function getDivisionalSignIndex(
  sidLon: number,
  division: 'D1' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12',
): number {
  const lon = normalizeDeg(sidLon);
  const rashiIdx = Math.floor(lon / 30) % 12;
  const degInSign = lon % 30;
  const isOdd = rashiIdx % 2 === 0;

  if (division === 'D1') return rashiIdx;
  if (division === 'D4') return (rashiIdx + Math.floor(degInSign / 7.5) * 3) % 12;
  if (division === 'D7') {
    return ((isOdd ? rashiIdx : (rashiIdx + 6) % 12) + Math.floor(degInSign / (30 / 7))) % 12;
  }
  if (division === 'D9') return Math.floor(lon / (30 / 9)) % 12;
  if (division === 'D12') return (rashiIdx + Math.floor(degInSign / 2.5)) % 12;

  // Dashamsa (D10): each sign split into ten 3° parts.
  // Odd signs start from same sign; Even signs start from 9th sign (+8).
  const part = Math.min(9, Math.floor(degInSign / 3));
  const startSign = isOdd ? rashiIdx : (rashiIdx + 8) % 12;
  return (startSign + part) % 12;
}

export function calculateDivisionalChart(
  chart: NatalChart,
  division: 'D1' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12',
): DivisionalChart {
  const labels: Record<'D1' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12', string> = {
    D1: 'Rashi (D1 — Body & Life)',
    D4: 'Chaturthamsha (D4 — Property, Assets & Home)',
    D7: 'Saptamsha (D7 — Creativity, Joy & Children)',
    D9: 'Navamsa (D9 — Dharma & Partnership)',
    D10: 'Dashamsa (D10 — Career & Karma)',
    D12: 'Dwadashamsha (D12 — Parents & Heritage)',
  };

  const ascSignIndex = getDivisionalSignIndex(chart.ascendantSidereal, division);
  const placements: DivisionalPlacement[] = chart.planets.map((p) => {
    const signIndex = getDivisionalSignIndex(p.siderealLongitude, division);
    const house = ((signIndex - ascSignIndex + 12) % 12) + 1;
    return {
      planet: p.planet,
      symbol: p.symbol,
      signIndex,
      signName: TROPICAL_SIGNS[signIndex],
      vedicSignName: VEDIC_SIGN_NAMES[signIndex],
      house,
      retrograde: p.retrograde,
    };
  });

  return {
    division,
    label: labels[division],
    ascendantSignIndex: ascSignIndex,
    ascendantSignName: TROPICAL_SIGNS[ascSignIndex],
    ascendantVedicName: VEDIC_SIGN_NAMES[ascSignIndex],
    placements,
  };
}

const VARA_NAMES: Array<{ name: string; lord: string }> = [
  { name: 'Ravivara (Sunday)', lord: 'Sun' },
  { name: 'Somavara (Monday)', lord: 'Moon' },
  { name: 'Mangalavara (Tuesday)', lord: 'Mars' },
  { name: 'Budhavara (Wednesday)', lord: 'Mercury' },
  { name: 'Guruvara (Thursday)', lord: 'Jupiter' },
  { name: 'Shukravara (Friday)', lord: 'Venus' },
  { name: 'Shanivara (Saturday)', lord: 'Saturn' },
];

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
];

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata',
  'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha',
  'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'];

function findPanchangTransitionHm(
  startDate: Date,
  stepDeg: number,
  tzOffsetHours: number,
  measureAngle: (d: Date) => number,
): string {
  const startIdx = Math.floor(normalizeDeg(measureAngle(startDate)) / stepDeg);
  const startLocalDay = new Date(startDate.getTime() + tzOffsetHours * 3600 * 1000)
    .toISOString()
    .slice(0, 10);

  let lo = startDate.getTime();
  let hi = lo;
  const hourMs = 3600 * 1000;
  let found = false;

  for (let h = 1; h <= 42; h++) {
    const t = startDate.getTime() + h * hourMs;
    const idx = Math.floor(normalizeDeg(measureAngle(new Date(t))) / stepDeg);
    if (idx !== startIdx) {
      hi = t;
      lo = t - hourMs;
      found = true;
      break;
    }
  }

  if (!found) return 'Tomorrow';

  for (let iter = 0; iter < 12; iter++) {
    const mid = (lo + hi) / 2;
    const idx = Math.floor(normalizeDeg(measureAngle(new Date(mid))) / stepDeg);
    if (idx === startIdx) lo = mid;
    else hi = mid;
  }

  const endLocal = new Date(hi + tzOffsetHours * 3600 * 1000);
  const endDay = endLocal.toISOString().slice(0, 10);
  const hm = `${String(endLocal.getUTCHours()).padStart(2, '0')}:${String(endLocal.getUTCMinutes()).padStart(2, '0')}`;
  return endDay !== startLocalDay ? `Next day ${hm}` : hm;
}

export function calculatePanchang(
  date: Date = new Date(),
  timezoneOffsetHours: number = 5.5,
): PanchangInfo {
  const astroTime = MakeTime(date);
  const ayanamsa = calculateLahiriAyanamsa(astroTime);

  const measureSunMoonDiff = (d: Date) => {
    const t = MakeTime(d);
    const ay = calculateLahiriAyanamsa(t);
    return normalizeDeg(EclipticGeoMoon(t).lon - ay - (SunPosition(t).elon - ay));
  };
  const measureMoonSid = (d: Date) => {
    const t = MakeTime(d);
    return normalizeDeg(EclipticGeoMoon(t).lon - calculateLahiriAyanamsa(t));
  };
  const measureYogaSum = (d: Date) => {
    const t = MakeTime(d);
    const ay = calculateLahiriAyanamsa(t);
    return normalizeDeg(SunPosition(t).elon - ay + (EclipticGeoMoon(t).lon - ay));
  };

  const sunSid = normalizeDeg(SunPosition(astroTime).elon - ayanamsa);
  const moonSid = normalizeDeg(EclipticGeoMoon(astroTime).lon - ayanamsa);

  const localMs = date.getTime() + timezoneOffsetHours * 3600 * 1000;
  const localDate = new Date(localMs);
  const dow = localDate.getUTCDay();
  const vara = VARA_NAMES[dow];

  const diff = normalizeDeg(moonSid - sunSid);
  const tithiIndex = Math.min(29, Math.floor(diff / 12));
  const paksha: 'Shukla' | 'Krishna' = tithiIndex < 15 ? 'Shukla' : 'Krishna';

  const nak = getNakshatraInfo(moonSid);

  const yogaSum = normalizeDeg(sunSid + moonSid);
  const yogaIdx = Math.min(26, Math.floor(yogaSum / (360 / 27)));

  const halfTithi = Math.min(59, Math.floor(diff / 6));
  let karana: string;
  if (halfTithi === 0) karana = 'Kimstughna';
  else if (halfTithi === 57) karana = 'Shakuni';
  else if (halfTithi === 58) karana = 'Chatushpada';
  else if (halfTithi === 59) karana = 'Naga';
  else karana = MOVABLE_KARANAS[(halfTithi - 1) % 7];

  const nakSpan = 360 / 27;

  return {
    dateIso: localDate.toISOString().slice(0, 10),
    vara: vara.name,
    varaLord: vara.lord,
    tithiNumber: tithiIndex + 1,
    tithiName: TITHI_NAMES[tithiIndex],
    tithiEndsAt: findPanchangTransitionHm(date, 12, timezoneOffsetHours, measureSunMoonDiff),
    paksha,
    nakshatra: nak.nakshatra,
    nakshatraPada: nak.pada,
    nakshatraEndsAt: findPanchangTransitionHm(date, nakSpan, timezoneOffsetHours, measureMoonSid),
    yoga: YOGA_NAMES[yogaIdx],
    yogaEndsAt: findPanchangTransitionHm(date, nakSpan, timezoneOffsetHours, measureYogaSum),
    karana,
  };
}

// --- Ashtakoota Guna Milan (36 Points) ---

const RASHI_LORDS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

// 0=Brahmin(Water), 1=Kshatriya(Fire), 2=Vaishya(Earth), 3=Shudra(Air) -> higher/equal for A gives 1
const RASHI_VARNA = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0];
const VARNA_LABELS = ['Brahmin', 'Kshatriya', 'Vaishya', 'Shudra'];

// Nakshatra attributes (27 entries each)
const NAK_GANA = [
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva', 'Deva', 'Rakshasa',
  'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa',
  'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
];

const NAK_NADI = [
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
  'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
];

const NAK_YONI = [
  'Horse', 'Elephant', 'Sheep', 'Serpent', 'Serpent', 'Dog', 'Cat', 'Sheep', 'Cat',
  'Rat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Buffalo', 'Tiger', 'Deer', 'Deer',
  'Dog', 'Monkey', 'Mongoose', 'Monkey', 'Lion', 'Horse', 'Lion', 'Cow', 'Elephant',
];

const PLANET_FRIENDS: Record<string, Set<string>> = {
  Sun: new Set(['Moon', 'Mars', 'Jupiter']),
  Moon: new Set(['Sun', 'Mercury']),
  Mars: new Set(['Sun', 'Moon', 'Jupiter']),
  Mercury: new Set(['Sun', 'Venus']),
  Jupiter: new Set(['Sun', 'Moon', 'Mars']),
  Venus: new Set(['Mercury', 'Saturn']),
  Saturn: new Set(['Mercury', 'Venus']),
};

const PLANET_ENEMIES: Record<string, Set<string>> = {
  Sun: new Set(['Venus', 'Saturn']),
  Moon: new Set([]),
  Mars: new Set(['Mercury']),
  Mercury: new Set(['Moon']),
  Jupiter: new Set(['Mercury', 'Venus']),
  Venus: new Set(['Sun', 'Moon']),
  Saturn: new Set(['Sun', 'Moon', 'Mars']),
};

function checkMangalDosha(chart: NatalChart): {
  hasDosha: boolean;
  rawDosha: boolean;
  cancelled: boolean;
  house: number;
  reason: string;
} {
  const mars = chart.planets.find((p) => p.planet === 'Mars')!;
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const jupiter = chart.planets.find((p) => p.planet === 'Jupiter')!;

  const doshaHouses = new Set([1, 2, 4, 7, 8, 12]);
  const lagnaHouse = mars.houseVedic;
  const moonHouse = ((mars.siderealSignIndex - moon.siderealSignIndex + 12) % 12) + 1;
  const rawDosha = doshaHouses.has(lagnaHouse) || doshaHouses.has(moonHouse);

  if (!rawDosha) {
    return {
      hasDosha: false,
      rawDosha: false,
      cancelled: false,
      house: lagnaHouse,
      reason: `Mars in H${lagnaHouse} Lagna / H${moonHouse} Moon (no Mangal Dosha)`,
    };
  }

  // Classical Parashari Mangal Dosha Parihara (cancellation rules)
  const marsSign = mars.siderealSignIndex;
  const ownOrExalted = marsSign === 0 || marsSign === 7 || marsSign === 9;
  const signExceptions: Record<number, number[]> = {
    2: [2, 5], // Gemini, Virgo
    4: [0, 7], // Aries, Scorpio
    7: [3, 9], // Cancer, Capricorn
    8: [8, 11], // Sagittarius, Pisces
    12: [1, 6], // Taurus, Libra
  };
  const houseSignCancelled =
    Boolean(signExceptions[lagnaHouse]?.includes(marsSign)) ||
    Boolean(signExceptions[moonHouse]?.includes(marsSign));

  const jupToMarsDist = ((marsSign - jupiter.siderealSignIndex + 12) % 12) + 1;
  const jupiterAspect =
    jupToMarsDist === 1 || jupToMarsDist === 5 || jupToMarsDist === 7 || jupToMarsDist === 9;

  const cancellations: string[] = [];
  if (ownOrExalted) cancellations.push(`${mars.dignity} Mars in ${mars.siderealSign}`);
  if (houseSignCancelled) cancellations.push(`House-${mars.siderealSign} Parihara`);
  if (jupiterAspect) cancellations.push('Jupiter aspect/conjunction');

  const cancelled = cancellations.length > 0;
  const placement = `Mars in H${lagnaHouse} (${mars.siderealSign}) / H${moonHouse} from Moon`;
  return {
    hasDosha: !cancelled,
    rawDosha: true,
    cancelled,
    house: lagnaHouse,
    reason: cancelled
      ? `${placement} — Cancelled via ${cancellations.join(' & ')}`
      : placement,
  };
}

export function calculateAshtakootaMilan(
  chartA: NatalChart,
  chartB: NatalChart,
): KundliMilanResult {
  const moonA = chartA.planets.find((p) => p.planet === 'Moon')!;
  const moonB = chartB.planets.find((p) => p.planet === 'Moon')!;

  const rashiA = moonA.siderealSignIndex;
  const rashiB = moonB.siderealSignIndex;

  const nakSize = 360 / 27;
  const nakA = Math.min(26, Math.floor(moonA.siderealLongitude / nakSize));
  const nakB = Math.min(26, Math.floor(moonB.siderealLongitude / nakSize));

  // 1. Varna (1 pt)
  const varnaA = RASHI_VARNA[rashiA];
  const varnaB = RASHI_VARNA[rashiB];
  const varnaPts = varnaA <= varnaB ? 1 : 0;

  // 2. Vashya (2 pts) - simplified element/type affinity
  const vashyaGroup = (r: number) =>
    [0, 1, 4, 8, 9].includes(r) ? 'Quadruped' : [2, 5, 6, 10].includes(r) ? 'Human' : r === 3 || r === 11 ? 'Water' : 'Insect';
  const vgA = vashyaGroup(rashiA);
  const vgB = vashyaGroup(rashiB);
  const vashyaPts = vgA === vgB ? 2 : 1;

  // 3. Tara (3 pts) - count mod 9
  const taraAB = ((nakB - nakA + 27) % 27) % 9;
  const taraBA = ((nakA - nakB + 27) % 27) % 9;
  const badTaras = new Set([2, 4, 6]); // 3rd (Vipat), 5th (Pratyak), 7th (Naidhana) in 0-indexed
  const taraPts =
    !badTaras.has(taraAB) && !badTaras.has(taraBA)
      ? 3
      : !badTaras.has(taraAB) || !badTaras.has(taraBA)
        ? 1.5
        : 0;

  // 4. Yoni (4 pts)
  const yoniA = NAK_YONI[nakA];
  const yoniB = NAK_YONI[nakB];
  const swornEnemies = new Set([
    'Cat-Rat', 'Rat-Cat', 'Snake-Mongoose', 'Mongoose-Snake',
    'Serpent-Mongoose', 'Mongoose-Serpent', 'Dog-Deer', 'Deer-Dog',
    'Lion-Elephant', 'Elephant-Lion', 'Cow-Tiger', 'Tiger-Cow',
    'Horse-Buffalo', 'Buffalo-Horse',
  ]);
  const yoniPts =
    yoniA === yoniB ? 4 : swornEnemies.has(`${yoniA}-${yoniB}`) ? 0 : 2;

  // 5. Graha Maitri (5 pts)
  const lordA = RASHI_LORDS[rashiA];
  const lordB = RASHI_LORDS[rashiB];
  let maitriPts = 3;
  if (lordA === lordB) maitriPts = 5;
  else {
    const aLikesB = PLANET_FRIENDS[lordA].has(lordB);
    const bLikesA = PLANET_FRIENDS[lordB].has(lordA);
    const aHatesB = PLANET_ENEMIES[lordA].has(lordB);
    const bHatesA = PLANET_ENEMIES[lordB].has(lordA);
    if (aLikesB && bLikesA) maitriPts = 5;
    else if ((aLikesB && !bHatesA) || (bLikesA && !aHatesB)) maitriPts = 4;
    else if (aHatesB && bHatesA) maitriPts = 0;
    else if (aHatesB || bHatesA) maitriPts = 1;
  }

  // 6. Gana (6 pts)
  const ganaA = NAK_GANA[nakA];
  const ganaB = NAK_GANA[nakB];
  let ganaPts = 0;
  if (ganaA === ganaB) ganaPts = 6;
  else if (
    (ganaA === 'Deva' && ganaB === 'Manushya') ||
    (ganaA === 'Manushya' && ganaB === 'Deva')
  ) {
    ganaPts = 5;
  } else if (ganaA === 'Manushya' || ganaB === 'Manushya') {
    ganaPts = 1;
  }

  // 7. Bhakoot (7 pts) with classical Rashi-lord friendship cancellation
  const rashiDiff = ((rashiB - rashiA + 12) % 12) + 1;
  const bhakootBad = new Set([2, 5, 6, 8, 9, 12]); // 2-12, 5-9, 6-8
  const rashiFriendly =
    lordA === lordB ||
    (PLANET_FRIENDS[lordA].has(lordB) && PLANET_FRIENDS[lordB].has(lordA));
  const bhakootCancelled = bhakootBad.has(rashiDiff) && rashiFriendly;
  const bhakootPts = !bhakootBad.has(rashiDiff) || bhakootCancelled ? 7 : 0;

  // 8. Nadi (8 pts)
  const nadiA = NAK_NADI[nakA];
  const nadiB = NAK_NADI[nakB];
  const nadiPts = nadiA !== nadiB ? 8 : 0;

  const kootas: AshtakootaItem[] = [
    { name: 'Varna', maxPoints: 1, points: varnaPts, personA: VARNA_LABELS[varnaA], personB: VARNA_LABELS[varnaB], note: 'Temperament & values' },
    { name: 'Vashya', maxPoints: 2, points: vashyaPts, personA: vgA, personB: vgB, note: 'Mutual magnetism' },
    { name: 'Tara', maxPoints: 3, points: taraPts, personA: NAKSHATRAS[nakA].name, personB: NAKSHATRAS[nakB].name, note: 'Destiny & timing harmony' },
    { name: 'Yoni', maxPoints: 4, points: yoniPts, personA: yoniA, personB: yoniB, note: 'Instinctive & physical bond' },
    { name: 'Graha Maitri', maxPoints: 5, points: maitriPts, personA: lordA, personB: lordB, note: 'Mental & Moon-lord friendship' },
    { name: 'Gana', maxPoints: 6, points: ganaPts, personA: ganaA, personB: ganaB, note: 'Core nature alignment' },
    {
      name: 'Bhakoot',
      maxPoints: 7,
      points: bhakootPts,
      personA: moonA.vedicSignName,
      personB: moonB.vedicSignName,
      note: bhakootCancelled
        ? 'Cancelled by Moon-lord friendship'
        : 'Emotional & prosperity flow',
    },
    { name: 'Nadi', maxPoints: 8, points: nadiPts, personA: nadiA, personB: nadiB, note: 'Vitality & physiological harmony' },
  ];

  const totalPoints = Number(
    kootas.reduce((acc, k) => acc + k.points, 0).toFixed(1),
  );

  const verdict =
    totalPoints >= 28
      ? 'Excellent Alignment (28–36)'
      : totalPoints >= 21
        ? 'Good Compatibility (21–27.5)'
        : totalPoints >= 18
          ? 'Acceptable with Mindful Effort (18–20.5)'
          : 'Challenging Match (< 18) — Examine D9 & Dasha';

  const doshaA = checkMangalDosha(chartA);
  const doshaB = checkMangalDosha(chartB);
  const mutualDoshaCancelled = doshaA.hasDosha && doshaB.hasDosha;

  return {
    totalPoints,
    maxPoints: 36,
    verdict,
    kootas,
    mangalDoshaA: mutualDoshaCancelled
      ? { ...doshaA, hasDosha: false, cancelled: true, reason: `${doshaA.reason} — Mutual match cancellation` }
      : doshaA,
    mangalDoshaB: mutualDoshaCancelled
      ? { ...doshaB, hasDosha: false, cancelled: true, reason: `${doshaB.reason} — Mutual match cancellation` }
      : doshaB,
  };
}

// --- Gochara (Moon-Relative Transits), Sade Sati & Classical Yogas ---

const GOCHARA_FAVORABLE: Record<string, Set<number>> = {
  Sun: new Set([3, 6, 10, 11]),
  Moon: new Set([1, 3, 6, 7, 10, 11]),
  Mars: new Set([3, 6, 11]),
  Mercury: new Set([2, 4, 6, 8, 10, 11]),
  Jupiter: new Set([2, 5, 7, 9, 11]),
  Venus: new Set([1, 2, 3, 4, 5, 8, 9, 11, 12]),
  Saturn: new Set([3, 6, 11]),
};

export function calculateGochara(
  chart: NatalChart,
  targetDate: Date = new Date(),
): {
  sadeSatiStatus: string;
  transits: GocharaTransit[];
} {
  const astroTime = MakeTime(targetDate);
  const ayanamsa = calculateLahiriAyanamsa(astroTime);
  const moonNatal = chart.planets.find((p) => p.planet === 'Moon')!;
  const moonRashi = moonNatal.siderealSignIndex;
  const ascRashi = Math.floor(chart.ascendantSidereal / 30) % 12;

  const bodies: Array<{ name: string; body: Body }> = [
    { name: 'Sun', body: Body.Sun },
    { name: 'Moon', body: Body.Moon },
    { name: 'Mars', body: Body.Mars },
    { name: 'Mercury', body: Body.Mercury },
    { name: 'Jupiter', body: Body.Jupiter },
    { name: 'Venus', body: Body.Venus },
    { name: 'Saturn', body: Body.Saturn },
  ];

  const av = calculateAshtakavarga(chart);
  let saturnHouseFromMoon = 1;
  const transits: GocharaTransit[] = bodies.map((b) => {
    const trop =
      b.name === 'Sun'
        ? SunPosition(astroTime).elon
        : b.name === 'Moon'
          ? EclipticGeoMoon(astroTime).lon
          : Ecliptic(GeoVector(b.body, astroTime, true)).elon;
    const sid = normalizeDeg(trop - ayanamsa);
    const signIdx = Math.floor(sid / 30) % 12;
    const houseFromMoon = ((signIdx - moonRashi + 12) % 12) + 1;
    const houseFromLagna = ((signIdx - ascRashi + 12) % 12) + 1;
    if (b.name === 'Saturn') saturnHouseFromMoon = houseFromMoon;
    const bindus = av.planets[b.name]?.[signIdx] ?? 4;
    const gocharaBase = GOCHARA_FAVORABLE[b.name]?.has(houseFromMoon) ?? false;
    const favorable = gocharaBase || bindus >= 5;

    return {
      planet: b.name,
      currentSign: `${TROPICAL_SIGNS[signIdx]} (${VEDIC_SIGN_NAMES[signIdx]})`,
      houseFromMoon,
      houseFromLagna,
      favorable,
      bindus,
      note:
        gocharaBase && bindus >= 4
          ? `Strong H${houseFromMoon} from Moon (${bindus}/8 BAV bindus)`
          : bindus >= 5
            ? `H${houseFromMoon} cushioned by ${bindus}/8 BAV bindus`
            : `H${houseFromMoon} from Moon (${bindus}/8 bindus) — mindful pacing`,
    };
  });

  const sadeSatiStatus =
    saturnHouseFromMoon === 12
      ? 'Active — Rising Phase (Saturn in 12th from Moon)'
      : saturnHouseFromMoon === 1
        ? 'Active — Peak Phase (Saturn transiting Natal Moon)'
        : saturnHouseFromMoon === 2
          ? 'Active — Setting Phase (Saturn in 2nd from Moon)'
          : 'Not Active';

  return { sadeSatiStatus, transits };
}

export function detectVargottamaPlanets(chart: NatalChart): string[] {
  const d9 = calculateDivisionalChart(chart, 'D9');
  return chart.planets
    .filter((p) => {
      const d9p = d9.placements.find((x) => x.planet === p.planet);
      return d9p && d9p.signIndex === p.siderealSignIndex;
    })
    .map((p) => p.planet);
}

export function detectVedicYogas(chart: NatalChart): VedicYoga[] {
  const yogas: VedicYoga[] = [];
  const getP = (name: string) => chart.planets.find((p) => p.planet === name)!;

  const sun = getP('Sun');
  const moon = getP('Moon');
  const merc = getP('Mercury');
  const venus = getP('Venus');
  const mars = getP('Mars');
  const jup = getP('Jupiter');
  const sat = getP('Saturn');

  const kendras = new Set([1, 4, 7, 10]);

  // 1. Gajakesari Yoga: Jupiter in Kendra from Moon
  const jupFromMoon = ((jup.siderealSignIndex - moon.siderealSignIndex + 12) % 12) + 1;
  if (kendras.has(jupFromMoon)) {
    yogas.push({
      name: 'Gajakesari Yoga',
      planets: ['Jupiter', 'Moon'],
      effect: 'Wisdom, emotional resilience, and respected leadership.',
    });
  }

  // 2. Budhaditya Yoga: Sun & Mercury in same sign
  if (sun.siderealSignIndex === merc.siderealSignIndex) {
    yogas.push({
      name: 'Budhaditya Yoga',
      planets: ['Sun', 'Mercury'],
      effect: merc.combust
        ? 'Sharp intellect & analytical authority (note Mercury combustion nuance).'
        : 'High analytical acuity, articulate communication, and strategic skill.',
    });
  }

  // 3. Chandra-Mangala Yoga: Moon & Mars in 1/1 or 1/7 axis
  const marsFromMoon = ((mars.siderealSignIndex - moon.siderealSignIndex + 12) % 12) + 1;
  if (marsFromMoon === 1 || marsFromMoon === 7) {
    yogas.push({
      name: 'Chandra-Mangala Yoga',
      planets: ['Moon', 'Mars'],
      effect: 'Self-made drive, entrepreneurial energy, and decisive courage.',
    });
  }

  // 4. Pancha Mahapurusha Yogas
  const mahapurushaCandidates: Array<{ p: typeof mars; yoga: string; trait: string }> = [
    { p: mars, yoga: 'Ruchaka Mahapurusha Yoga', trait: 'Courage, command, and executive vigor.' },
    { p: merc, yoga: 'Bhadra Mahapurusha Yoga', trait: 'Wit, scholarship, and commercial fluency.' },
    { p: jup, yoga: 'Hamsa Mahapurusha Yoga', trait: 'Ethical clarity, mentorship, and good fortune.' },
    { p: venus, yoga: 'Malavya Mahapurusha Yoga', trait: 'Refinement, artistic grace, and relational harmony.' },
    { p: sat, yoga: 'Sasha Mahapurusha Yoga', trait: 'Endurance, structural authority, and long-term mastery.' },
  ];
  for (const c of mahapurushaCandidates) {
    if (
      kendras.has(c.p.houseVedic) &&
      (c.p.dignity === 'Own Sign' || c.p.dignity === 'Exalted')
    ) {
      yogas.push({
        name: c.yoga,
        planets: [c.p.planet],
        effect: c.trait,
      });
    }
  }

  // 5. Vargottama Planets
  const vargottama = detectVargottamaPlanets(chart);
  if (vargottama.length > 0) {
    yogas.push({
      name: 'Vargottama Strength',
      planets: vargottama,
      effect: `${vargottama.join(', ')} occupy the same sign in D1 & D9, amplifying stability and results.`,
    });
  }

  return yogas;
}

const TARA_BALA_TABLE: Array<{
  name: string;
  quality: ForecastContext['taraBala']['quality'];
}> = [
  { name: 'Janma (Birth Star — Self-Focus)', quality: 'Mixed' },
  { name: 'Sampat (Wealth & Momentum)', quality: 'Auspicious' },
  { name: 'Vipat (Caution & Patience)', quality: 'Caution' },
  { name: 'Kshema (Ease & Wellbeing)', quality: 'Auspicious' },
  { name: 'Pratyak (Resistance — Stay Steady)', quality: 'Caution' },
  { name: 'Sadhana (Achievement & Breakthrough)', quality: 'Auspicious' },
  { name: 'Naidhana (Karmic Test — Avoid Risk)', quality: 'Caution' },
  { name: 'Mitra (Allies & Flow)', quality: 'Auspicious' },
  { name: 'Parama Mitra (Peak Support)', quality: 'Auspicious' },
];

export function buildForecastContext(
  chart: NatalChart,
  horizon: 'daily' | 'monthly',
  targetDate: Date = new Date(),
): ForecastContext {
  const astroTime = MakeTime(targetDate);
  const ayanamsa = calculateLahiriAyanamsa(astroTime);
  const moonSidNow = normalizeDeg(EclipticGeoMoon(astroTime).lon - ayanamsa);
  const moonSignIdxNow = Math.floor(moonSidNow / 30) % 12;

  const natalMoon = chart.planets.find((p) => p.planet === 'Moon')!;
  const ascSidIdx = Math.floor(chart.ascendantSidereal / 30) % 12;

  const nakSize = 360 / 27;
  const natalNakIdx = Math.min(26, Math.floor(natalMoon.siderealLongitude / nakSize));
  const todayNakIdx = Math.min(26, Math.floor(moonSidNow / nakSize));
  const taraOffset = (todayNakIdx - natalNakIdx + 27) % 27;
  const taraNum = (taraOffset % 9) + 1;
  const taraInfo = TARA_BALA_TABLE[taraNum - 1];

  const panchang = calculatePanchang(targetDate, chart.input.timezoneOffsetHours);
  const dasha = calculateVimshottariDasha(chart, targetDate);

  const startDate = targetDate.toISOString().slice(0, 10);
  const endDate =
    horizon === 'daily'
      ? startDate
      : new Date(targetDate.getTime() + 30 * 24 * 3600 * 1000)
          .toISOString()
          .slice(0, 10);

  const upcomingPeaks = calculateUpcomingTransits(
    chart.planets,
    targetDate,
    horizon === 'daily' ? 3 : 30,
  );

  const activeSubPeriods = dasha.currentPratyantardashas.filter(
    (pd) => pd.endDate >= startDate && pd.startDate <= endDate,
  );

  return {
    horizon,
    startDate,
    endDate,
    panchang,
    taraBala: {
      number: taraNum,
      name: taraInfo.name,
      quality: taraInfo.quality,
    },
    moonTransitSign: `${TROPICAL_SIGNS[moonSignIdxNow]} (${VEDIC_SIGN_NAMES[moonSignIdxNow]})`,
    moonHouseFromAsc: ((moonSignIdxNow - ascSidIdx + 12) % 12) + 1,
    moonHouseFromMoon: ((moonSignIdxNow - natalMoon.siderealSignIndex + 12) % 12) + 1,
    activeDashaLine: `${dasha.currentMahadasha.lord} MD / ${dasha.currentAntardasha.lord} AD / ${dasha.currentPratyantardasha.lord} PD`,
    upcomingPeaks,
    activeSubPeriods,
  };
}

// --- Parashari Bhinnashtakavarga & Sarvashtakavarga (337 Bindus) ---

const ASHTAKAVARGA_RULES: Record<string, Record<string, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Ascendant: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Ascendant: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Ascendant: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Ascendant: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Ascendant: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Ascendant: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Ascendant: [1, 3, 4, 6, 10, 11],
  },
};

export function calculateAshtakavarga(chart: NatalChart): AshtakavargaTable {
  const refSignIndex: Record<string, number> = {
    Ascendant: Math.floor(chart.ascendantSidereal / 30) % 12,
  };
  for (const p of chart.planets) {
    if (ASHTAKAVARGA_RULES[p.planet]) {
      refSignIndex[p.planet] = p.siderealSignIndex;
    }
  }

  const planets: Record<string, number[]> = {};
  const sarva = new Array<number>(12).fill(0);

  for (const [targetPlanet, refs] of Object.entries(ASHTAKAVARGA_RULES)) {
    const row = new Array<number>(12).fill(0);
    for (const [refName, offsets] of Object.entries(refs)) {
      const baseSign = refSignIndex[refName];
      for (const offset of offsets) {
        const signIdx = (baseSign + offset - 1) % 12;
        row[signIdx] += 1;
      }
    }
    planets[targetPlanet] = row;
    for (let s = 0; s < 12; s++) sarva[s] += row[s];
  }

  return {
    signs: [...TROPICAL_SIGNS],
    planets,
    sarvashtakavarga: sarva,
  };
}

// --- Tajika Varshaphal (Annual Solar Return, Muntha & Mudda Dasha) ---

const MUDDA_DAYS: Array<{ lord: string; days: number }> = [
  { lord: 'Ketu', days: 21.306 },
  { lord: 'Venus', days: 60.875 },
  { lord: 'Sun', days: 18.263 },
  { lord: 'Moon', days: 30.438 },
  { lord: 'Mars', days: 21.306 },
  { lord: 'Rahu', days: 54.788 },
  { lord: 'Jupiter', days: 48.7 },
  { lord: 'Saturn', days: 57.831 },
  { lord: 'Mercury', days: 51.744 },
];

/**
 * Finds the exact Tajika Solar Return instant for `targetYear` (when sidereal Sun returns
 * to its exact natal sidereal degree) and builds the Varshaphal chart, Muntha & Mudda Dasha.
 */
export function calculateVarshaphal(
  chart: NatalChart,
  targetYear: number = new Date().getUTCFullYear(),
): VarshaphalResult {
  const birthYear = Number(chart.input.date.slice(0, 4));
  const completedYears = Math.max(0, targetYear - birthYear);

  const birthTime = MakeTime(new Date(chart.utcIso));
  const natalSunSid = normalizeDeg(
    SunPosition(birthTime).elon - calculateLahiriAyanamsa(birthTime),
  );
  const approxUtcMs =
    new Date(chart.utcIso).getTime() + completedYears * 365.24219 * 24 * 3600 * 1000;

  // Secant / Newton refinement to find exact Sun sidereal return within < 10 seconds
  let tMs = approxUtcMs;
  for (let i = 0; i < 8; i++) {
    const t = MakeTime(new Date(tMs));
    const ayan = calculateLahiriAyanamsa(t);
    const sunSid = normalizeDeg(SunPosition(t).elon - ayan);
    let diff = natalSunSid - sunSid;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 0.0001) break;
    // Sun moves ~0.9856°/day
    tMs += (diff / 0.985647) * 24 * 3600 * 1000;
  }

  const returnTime = MakeTime(new Date(tMs));
  const ayan = calculateLahiriAyanamsa(returnTime);
  const { ascendant } = calculateAscendantAndMC(
    returnTime,
    chart.input.latitude,
    chart.input.longitude,
  );
  const varshaAscSid = normalizeDeg(ascendant - ayan);
  const varshaAscIdx = Math.floor(varshaAscSid / 30) % 12;

  const natalAscIdx = Math.floor(chart.ascendantSidereal / 30) % 12;
  const munthaIdx = (natalAscIdx + completedYears) % 12;
  const munthaHouse = ((munthaIdx - varshaAscIdx + 12) % 12) + 1;

  const bodies: Array<{ name: string; symbol: string; body: Body | null }> = [
    { name: 'Sun', symbol: '☉', body: Body.Sun },
    { name: 'Moon', symbol: '☽', body: Body.Moon },
    { name: 'Mercury', symbol: '☿', body: Body.Mercury },
    { name: 'Venus', symbol: '♀', body: Body.Venus },
    { name: 'Mars', symbol: '♂', body: Body.Mars },
    { name: 'Jupiter', symbol: '♃', body: Body.Jupiter },
    { name: 'Saturn', symbol: '♄', body: Body.Saturn },
    { name: 'Rahu / North Node', symbol: '☊', body: null },
    { name: 'Ketu / South Node', symbol: '☋', body: null },
  ];

  const T = returnTime.tt / 36525;
  const meanNodeTrop = normalizeDeg(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T * T,
  );

  let moonSidVarsha = 0;
  const placements: DivisionalPlacement[] = bodies.map((b) => {
    const trop =
      b.name === 'Sun'
        ? SunPosition(returnTime).elon
        : b.name === 'Moon'
          ? EclipticGeoMoon(returnTime).lon
          : b.name === 'Rahu / North Node'
            ? meanNodeTrop
            : b.name === 'Ketu / South Node'
              ? normalizeDeg(meanNodeTrop + 180)
              : Ecliptic(GeoVector(b.body!, returnTime, true)).elon;
    const sid = normalizeDeg(trop - ayan);
    if (b.name === 'Moon') moonSidVarsha = sid;
    const signIndex = Math.floor(sid / 30) % 12;
    return {
      planet: b.name,
      symbol: b.symbol,
      signIndex,
      signName: TROPICAL_SIGNS[signIndex],
      vedicSignName: VEDIC_SIGN_NAMES[signIndex],
      house: ((signIndex - varshaAscIdx + 12) % 12) + 1,
      retrograde: b.name.includes('Node'),
    };
  });

  // Mudda Dasha starting from Varsha Moon Nakshatra Lord
  const nakSize = 360 / 27;
  const nakIdx = Math.min(26, Math.floor(moonSidVarsha / nakSize));
  const startLord = NAKSHATRAS[nakIdx].lord;
  const startSeq = MUDDA_DAYS.findIndex((d) => d.lord === startLord);
  const nowMs = Date.now();

  let cursor = tMs;
  const muddaDashas: DashaPeriod[] = [];
  for (let i = 0; i < 9; i++) {
    const item = MUDDA_DAYS[(startSeq + i) % 9];
    const end = cursor + item.days * 24 * 3600 * 1000;
    muddaDashas.push({
      lord: item.lord,
      startDate: toYmd(cursor),
      endDate: toYmd(end),
      years: Number((item.days / 365.25).toFixed(2)),
      isCurrent: nowMs >= cursor && nowMs < end,
    });
    cursor = end;
  }

  const localReturnIso = new Date(
    tMs + chart.input.timezoneOffsetHours * 3600 * 1000,
  )
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  return {
    year: targetYear,
    completedYears,
    solarReturnLocalIso: localReturnIso,
    varshaLagnaSign: TROPICAL_SIGNS[varshaAscIdx],
    varshaLagnaVedic: VEDIC_SIGN_NAMES[varshaAscIdx],
    munthaSign: TROPICAL_SIGNS[munthaIdx],
    munthaVedic: VEDIC_SIGN_NAMES[munthaIdx],
    munthaHouse,
    chart: {
      division: 'SR',
      label: `Varshaphal (${targetYear} Solar Return)`,
      ascendantSignIndex: varshaAscIdx,
      ascendantSignName: TROPICAL_SIGNS[varshaAscIdx],
      ascendantVedicName: VEDIC_SIGN_NAMES[varshaAscIdx],
      placements,
    },
    muddaDashas,
  };
}

// --- Drik Panchang Style Muhurta: Sunrise/Sunset, Rahu Kaal, Abhijit & Choghadiya ---

const RAHU_KAAL_SLOT = [8, 2, 7, 5, 6, 4, 3]; // Sun..Sat (1-indexed 8th parts of daytime)
const YAMAGANDA_SLOT = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SLOT = [7, 6, 5, 4, 3, 2, 1];

const CHOGHADIYA_ORDER: ChoghadiyaSlot['name'][] = [
  'Udveg',
  'Char',
  'Labh',
  'Amrit',
  'Kaal',
  'Shubh',
  'Rog',
];
const CHOGHADIYA_START_IDX = [0, 3, 6, 2, 5, 1, 4]; // Sun..Sat starting Choghadiya
const CHOGHADIYA_GOOD = new Set<ChoghadiyaSlot['name']>(['Amrit', 'Shubh', 'Labh', 'Char']);

function formatLocalHm(utcMs: number, tzOffsetHours: number): string {
  const local = new Date(utcMs + tzOffsetHours * 3600 * 1000);
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getMoonPhaseLabel(angle: number): string {
  if (angle < 22.5 || angle >= 337.5) return 'New Moon (Amavasya)';
  if (angle < 67.5) return 'Waxing Crescent';
  if (angle < 112.5) return 'First Quarter';
  if (angle < 157.5) return 'Waxing Gibbous';
  if (angle < 202.5) return 'Full Moon (Purnima)';
  if (angle < 247.5) return 'Waning Gibbous';
  if (angle < 292.5) return 'Last Quarter';
  return 'Waning Crescent';
}

export function calculateDailyMuhurta(
  date: Date = new Date(),
  latitude = 28.6139,
  longitude = 77.209,
  tzOffsetHours = 5.5,
): DailyMuhurtaSummary {
  const localMs = date.getTime() + tzOffsetHours * 3600 * 1000;
  const localDate = new Date(localMs);
  const localMidnightUtcMs =
    Date.UTC(
      localDate.getUTCFullYear(),
      localDate.getUTCMonth(),
      localDate.getUTCDate(),
      0,
      0,
      0,
    ) -
    tzOffsetHours * 3600 * 1000;

  const observer = new Observer(latitude, longitude, 0);
  const riseAstro = SearchRiseSet(Body.Sun, observer, +1, new Date(localMidnightUtcMs), 1.5);
  const riseMs = riseAstro ? riseAstro.date.getTime() : localMidnightUtcMs + 6 * 3600 * 1000;
  const setAstro = SearchRiseSet(Body.Sun, observer, -1, new Date(riseMs), 1.5);
  const setMs = setAstro ? setAstro.date.getTime() : riseMs + 12 * 3600 * 1000;

  const dayDuration = setMs - riseMs;
  const slotMs = dayDuration / 8;
  const dow = localDate.getUTCDay(); // 0=Sun..6=Sat

  const makeSlotWindow = (
    name: string,
    slotIndex1Based: number,
    quality: DailyMuhurtaSummary['rahuKaal']['quality'],
    note: string,
  ) => {
    const start = riseMs + (slotIndex1Based - 1) * slotMs;
    const end = start + slotMs;
    return {
      name,
      startTime: formatLocalHm(start, tzOffsetHours),
      endTime: formatLocalHm(end, tzOffsetHours),
      quality,
      note,
    };
  };

  // Abhijit Muhurta = 8th of 15 daytime Muhurtas (centered on solar noon)
  const muhurtaMs = dayDuration / 15;
  const abhijitStart = riseMs + 7 * muhurtaMs;
  const abhijitEnd = abhijitStart + muhurtaMs;

  const chogStart = CHOGHADIYA_START_IDX[dow];
  const choghadiyaDay: ChoghadiyaSlot[] = Array.from({ length: 8 }, (_, idx) => {
    const slotName = CHOGHADIYA_ORDER[(chogStart + idx) % 7];
    const start = riseMs + idx * slotMs;
    const end = start + slotMs;
    return {
      name: slotName,
      startTime: formatLocalHm(start, tzOffsetHours),
      endTime: formatLocalHm(end, tzOffsetHours),
      favorable: CHOGHADIYA_GOOD.has(slotName),
    };
  });

  const phaseAngle = MoonPhase(date);
  const illumPct = Math.round(Illumination(Body.Moon, date).phase_fraction * 100);

  return {
    sunrise: formatLocalHm(riseMs, tzOffsetHours),
    sunset: formatLocalHm(setMs, tzOffsetHours),
    moonPhaseName: getMoonPhaseLabel(phaseAngle),
    moonIlluminationPct: illumPct,
    rahuKaal: makeSlotWindow(
      'Rahu Kaal',
      RAHU_KAAL_SLOT[dow],
      'Inauspicious',
      'Avoid launching major new agreements or purchases during this window.',
    ),
    yamaganda: makeSlotWindow(
      'Yamaganda',
      YAMAGANDA_SLOT[dow],
      'Inauspicious',
      'Best kept for routine wrap-up rather than high-stakes launches.',
    ),
    gulikaKaal: makeSlotWindow(
      'Gulika Kaal',
      GULIKA_SLOT[dow],
      'Neutral',
      'Traditional repeating-action window; neutral for steady work.',
    ),
    abhijitMuhurta: {
      name: 'Abhijit Muhurta',
      startTime: formatLocalHm(abhijitStart, tzOffsetHours),
      endTime: formatLocalHm(abhijitEnd, tzOffsetHours),
      quality: dow === 3 ? 'Neutral' : 'Auspicious',
      note:
        dow === 3
          ? 'Midday solar peak (traditionally muted on Wednesdays).'
          : 'Peak auspicious midday window for key calls, starts, and decisions.',
    },
    choghadiyaDay,
  };
}

// --- Shadbala (6-Fold Parashari Planetary Strength in Rupas) ---

const SHADBALA_REQUIRED_RUPAS: Record<string, number> = {
  Sun: 6.5,
  Moon: 6.0,
  Mars: 5.0,
  Mercury: 7.0,
  Jupiter: 6.5,
  Venus: 5.5,
  Saturn: 5.0,
};

const NAISARGIKA_RUPAS: Record<string, number> = {
  Sun: 1.0,
  Moon: 0.86,
  Venus: 0.71,
  Jupiter: 0.57,
  Mercury: 0.43,
  Mars: 0.29,
  Saturn: 0.14,
};

const DEBILITATION_DEGS: Record<string, number> = {
  Sun: 190, // 10° Libra
  Moon: 213, // 3° Scorpio
  Mars: 118, // 28° Cancer
  Mercury: 345, // 15° Pisces
  Jupiter: 275, // 5° Capricorn
  Venus: 177, // 27° Virgo
  Saturn: 20, // 20° Aries
};

const OWN_SIGNS: Record<string, number[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
};

const DIGBALA_ZERO_HOUSE: Record<string, number> = {
  Sun: 4, // 0 at H4 IC, 60 at H10 MC
  Mars: 4,
  Jupiter: 7, // 0 at H7 DSC, 60 at H1 ASC
  Mercury: 7,
  Moon: 10, // 0 at H10 MC, 60 at H4 IC
  Venus: 10,
  Saturn: 1, // 0 at H1 ASC, 60 at H7 DSC
};

function getVargaSign(sidLon: number, div: 1 | 2 | 3 | 7 | 9 | 12 | 30): number {
  const lon = normalizeDeg(sidLon);
  const rashi = Math.floor(lon / 30) % 12;
  const deg = lon % 30;
  const isOdd = rashi % 2 === 0;
  if (div === 1) return rashi;
  if (div === 2) return deg < 15 ? (isOdd ? 4 : 3) : isOdd ? 3 : 4; // Sun (Leo=4), Moon (Cancer=3)
  if (div === 3) return (rashi + Math.floor(deg / 10) * 4) % 12;
  if (div === 7) return ((isOdd ? rashi : (rashi + 6) % 12) + Math.floor(deg / (30 / 7))) % 12;
  if (div === 9) return Math.floor(lon / (30 / 9)) % 12;
  if (div === 12) return (rashi + Math.floor(deg / 2.5)) % 12;
  // D30 Trimshamsha
  if (isOdd) {
    if (deg < 5) return 0; // Mars
    if (deg < 10) return 10; // Saturn
    if (deg < 18) return 8; // Jupiter
    if (deg < 25) return 2; // Mercury
    return 6; // Venus
  }
  if (deg < 5) return 1;
  if (deg < 12) return 5;
  if (deg < 20) return 11;
  if (deg < 25) return 9;
  return 7;
}

function vargajaVirupas(planet: string, signIdx: number): number {
  if (OWN_SIGNS[planet]?.includes(signIdx)) return 30;
  const rLord = RASHI_LORDS[signIdx];
  if (PLANET_FRIENDS[planet]?.has(rLord)) return 22.5;
  if (PLANET_ENEMIES[planet]?.has(rLord)) return 7.5;
  return 15;
}

function parashariAspectWeight(viewer: string, houseStep: number): number {
  if (houseStep === 7) return 1.0;
  if (viewer === 'Mars' && (houseStep === 4 || houseStep === 8)) return 1.0;
  if (viewer === 'Jupiter' && (houseStep === 5 || houseStep === 9)) return 1.0;
  if (viewer === 'Saturn' && (houseStep === 3 || houseStep === 10)) return 1.0;
  if (houseStep === 4 || houseStep === 8) return 0.75;
  if (houseStep === 5 || houseStep === 9) return 0.5;
  if (houseStep === 3 || houseStep === 10) return 0.25;
  return 0;
}

export function calculateShadbala(chart: NatalChart): ShadbalaItem[] {
  const core = chart.planets.filter((p) => p.planet in SHADBALA_REQUIRED_RUPAS);
  const sunLon = chart.planets.find((p) => p.planet === 'Sun')!.siderealLongitude;
  const moonLon = chart.planets.find((p) => p.planet === 'Moon')!.siderealLongitude;
  const moonElongation = shortestAngleDiff(moonLon, sunLon); // 0..180
  const isWaxing = normalizeDeg(moonLon - sunLon) < 180;

  // True birth sunrise/sunset diurnal arc via SearchRiseSet
  const birthUtc = birthInputToUtcDate(chart.input);
  const birthMs = birthUtc.getTime();
  const tz = chart.input.timezoneOffsetHours;
  const localBirth = new Date(birthMs + tz * 3600 * 1000);
  const localMidnightUtcMs =
    Date.UTC(
      localBirth.getUTCFullYear(),
      localBirth.getUTCMonth(),
      localBirth.getUTCDate(),
      0,
      0,
      0,
    ) -
    tz * 3600 * 1000;
  const observer = new Observer(chart.input.latitude, chart.input.longitude, 0);
  const riseAstro = SearchRiseSet(Body.Sun, observer, +1, new Date(localMidnightUtcMs), 1.5);
  const riseMs = riseAstro ? riseAstro.date.getTime() : localMidnightUtcMs + 6 * 3600 * 1000;
  const setAstro = SearchRiseSet(Body.Sun, observer, -1, new Date(riseMs), 1.5);
  const setMs = setAstro ? setAstro.date.getTime() : riseMs + 12 * 3600 * 1000;

  const isDayBirth = birthMs >= riseMs && birthMs < setMs;
  const noonMs = (riseMs + setMs) / 2;
  const midnightMs = setMs + (24 * 3600 * 1000 - (setMs - riseMs)) / 2;
  const natonnataRatio = Math.max(
    0,
    Math.min(1, 1 - Math.abs(birthMs - noonMs) / (12 * 3600 * 1000)),
  );
  const dow = localBirth.getUTCDay();
  const varaLord = VARA_NAMES[dow].lord;
  const hoursSinceSunrise = normalizeDeg(((birthMs - riseMs) / (3600 * 1000)) * 15) / 15;
  const horaOrder = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'];
  const horaStart = horaOrder.indexOf(varaLord);
  const horaLord = horaOrder[(horaStart + Math.floor(hoursSinceSunrise)) % 7];

  return core.map((p) => {
    // 1. Sthana Bala (Virupas -> Rupas)
    const debilDeg = DEBILITATION_DEGS[p.planet] ?? 0;
    const uchchaVirupas = (shortestAngleDiff(p.siderealLongitude, debilDeg) / 180) * 60;
    const saptavargaVirupas = ([1, 2, 3, 7, 9, 12, 30] as const).reduce(
      (sum, div) => sum + vargajaVirupas(p.planet, getVargaSign(p.siderealLongitude, div)),
      0,
    );
    const d1Even = getVargaSign(p.siderealLongitude, 1) % 2 === 1;
    const d9Even = getVargaSign(p.siderealLongitude, 9) % 2 === 1;
    const femalePlanet = p.planet === 'Moon' || p.planet === 'Venus';
    const ojaYugma =
      ((femalePlanet ? d1Even : !d1Even) ? 15 : 0) +
      ((femalePlanet ? d9Even : !d9Even) ? 15 : 0);
    const house = p.houseBhavaChalit ?? p.houseVedic;
    const kendraVirupas =
      [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;
    const decPart = Math.floor((p.siderealDegree % 30) / 10);
    const drekkanaVirupas =
      (decPart === 0 && (p.planet === 'Sun' || p.planet === 'Jupiter' || p.planet === 'Mars')) ||
      (decPart === 1 && (p.planet === 'Mercury' || p.planet === 'Saturn')) ||
      (decPart === 2 && (p.planet === 'Moon' || p.planet === 'Venus'))
        ? 15
        : 0;
    const sthanaBala = Number(
      ((uchchaVirupas + saptavargaVirupas + ojaYugma + kendraVirupas + drekkanaVirupas) / 60).toFixed(2),
    );

    // 2. Dig Bala from zero-strength Bhava cusp longitude
    const zeroHouse = DIGBALA_ZERO_HOUSE[p.planet] ?? 7;
    const zeroCuspLon =
      chart.bhavaChalitCusps?.[zeroHouse - 1] ??
      normalizeDeg(chart.ascendantSidereal + (zeroHouse - 1) * 30);
    const digBala = Number(
      ((shortestAngleDiff(p.siderealLongitude, zeroCuspLon) / 180) * 1).toFixed(2),
    );

    // 3. Kala Bala (True Diurnal Natonnata + Paksha + Tribhaga + Vara/Hora)
    const dayTriplet = p.planet === 'Sun' || p.planet === 'Jupiter' || p.planet === 'Venus';
    const nightTriplet = p.planet === 'Moon' || p.planet === 'Mars' || p.planet === 'Saturn';
    const natonnata =
      p.planet === 'Mercury'
        ? 60
        : dayTriplet
          ? natonnataRatio * 60
          : (1 - natonnataRatio) * 60;
    const isNaturalBenefic =
      p.planet === 'Jupiter' || p.planet === 'Venus' || p.planet === 'Mercury' || (p.planet === 'Moon' && isWaxing);
    const rawPaksha = (moonElongation / 180) * 60;
    const paksha = isNaturalBenefic ? rawPaksha : 60 - rawPaksha;
    const tribhaga =
      p.planet === 'Jupiter' || (isDayBirth && nightTriplet) || (!isDayBirth && dayTriplet) ? 20 : 10;
    const varaHora = (p.planet === varaLord ? 45 : 0) + (p.planet === horaLord ? 60 : 0);
    const ayanaBase = Math.abs(Math.sin(((p.siderealLongitude + 23.44) * Math.PI) / 180)) * 40 + 20;
    const kalaBala = Number(
      ((natonnata + paksha + tribhaga + varaHora + ayanaBase + (midnightMs ? 15 : 15)) / 60).toFixed(2),
    );

    // 4. Chesta Bala
    const chestaVirupas =
      p.planet === 'Sun'
        ? ayanaBase
        : p.planet === 'Moon'
          ? rawPaksha
          : p.retrograde
            ? 56
            : Math.min(48, 18 + (shortestAngleDiff(p.siderealLongitude, sunLon) / 180) * 30);
    const chestaBala = Number((chestaVirupas / 60).toFixed(2));

    const naisargikaBala = NAISARGIKA_RUPAS[p.planet];

    // 5. Drik Bala using exact Parashari Graha Drishti
    let drikVirupas = 18;
    for (const other of core) {
      if (other.planet === p.planet) continue;
      const houseStep = ((p.siderealSignIndex - other.siderealSignIndex + 12) % 12) + 1;
      const weight = parashariAspectWeight(other.planet, houseStep);
      if (weight <= 0) continue;
      const orbFactor = Math.max(0.25, 1 - shortestAngleDiff(other.siderealLongitude, p.siderealLongitude) / 180);
      const otherIsBenefic =
        other.planet === 'Jupiter' ||
        other.planet === 'Venus' ||
        other.planet === 'Mercury' ||
        (other.planet === 'Moon' && isWaxing);
      drikVirupas += (otherIsBenefic ? 15 : -8) * weight * orbFactor;
    }
    const drikBala = Number((Math.max(6, drikVirupas) / 60).toFixed(2));

    const totalRupas = Number(
      (
        sthanaBala +
        digBala +
        kalaBala +
        chestaBala +
        naisargikaBala +
        drikBala
      ).toFixed(2),
    );
    const requiredRupas = SHADBALA_REQUIRED_RUPAS[p.planet];
    const percentage = Math.round((totalRupas / requiredRupas) * 100);
    const status: ShadbalaItem['status'] =
      percentage >= 100 ? 'Strong' : percentage >= 88 ? 'Balanced' : 'Needs Support';

    return {
      planet: p.planet,
      sthanaBala,
      digBala,
      kalaBala,
      chestaBala,
      naisargikaBala,
      drikBala,
      totalRupas,
      requiredRupas,
      percentage,
      status,
    };
  });
}

// --- 30-Day Opportunity & Caution Calendar Matrix ---

export function calculateMonthlyCalendar(
  chart: NatalChart,
  startDate: Date = new Date(),
  days = 30,
): MonthlyCalendarDay[] {
  const av = calculateAshtakavarga(chart);
  const natalMoon = chart.planets.find((p) => p.planet === 'Moon')!;
  const nakSize = 360 / 27;
  const natalNakIdx = Math.min(26, Math.floor(natalMoon.siderealLongitude / nakSize));
  const peaks = calculateUpcomingTransits(chart.planets, startDate, days);

  const calendar: MonthlyCalendarDay[] = [];
  for (let d = 0; d < days; d++) {
    const dayDate = new Date(startDate.getTime() + d * 24 * 3600 * 1000);
    const iso = dayDate.toISOString().slice(0, 10);
    const astroTime = MakeTime(dayDate);
    const ayanamsa = calculateLahiriAyanamsa(astroTime);
    const moonSid = normalizeDeg(EclipticGeoMoon(astroTime).lon - ayanamsa);
    const moonSignIdx = Math.floor(moonSid / 30) % 12;
    const moonHouseFromMoon = ((moonSignIdx - natalMoon.siderealSignIndex + 12) % 12) + 1;
    const todayNakIdx = Math.min(26, Math.floor(moonSid / nakSize));
    const taraNum = ((todayNakIdx - natalNakIdx + 27) % 27) % 9;
    const tara = TARA_BALA_TABLE[taraNum];
    const moonBindus = av.planets.Moon?.[moonSignIdx] ?? 4;

    const dayPeaks = peaks
      .filter((pk) => pk.peakDate === iso)
      .map((pk) => `${pk.transitPlanet} ${pk.aspectName} ${pk.natalPlanet}`);

    const score =
      (tara.quality === 'Auspicious' ? 2 : tara.quality === 'Mixed' ? 1 : -1) +
      (GOCHARA_FAVORABLE.Moon.has(moonHouseFromMoon) ? 1 : 0) +
      (moonBindus >= 5 ? 1 : moonBindus <= 2 ? -1 : 0);

    const dayRating: MonthlyCalendarDay['dayRating'] =
      score >= 3 ? 'Golden' : score <= 0 ? 'Mindful' : 'Balanced';

    const dayLabel = dayDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    const summary =
      dayRating === 'Golden'
        ? `Supportive ${tara.name.split(' ')[0]} Tara + ${moonBindus}/8 Moon bindus in ${TROPICAL_SIGNS[moonSignIdx]}. Great day for key initiatives.`
        : dayRating === 'Mindful'
          ? `${tara.name.split(' ')[0]} Tara with Moon in H${moonHouseFromMoon} (${moonBindus}/8 bindus). Keep commitments realistic and avoid rushed risks.`
          : `Steady ${tara.name.split(' ')[0]} Tara with Moon in ${TROPICAL_SIGNS[moonSignIdx]} (H${moonHouseFromMoon}). Productive for methodical follow-through.`;

    calendar.push({
      date: iso,
      dayLabel,
      taraName: tara.name.split(' ')[0],
      taraQuality: tara.quality,
      moonSign: TROPICAL_SIGNS[moonSignIdx],
      moonHouseFromMoon,
      moonBindus,
      exactPeaks: dayPeaks,
      dayRating,
      summary,
    });
  }

  return calendar;
}

// --- Birth-Time Verification Checkpoints ("Time Testing") ---

export function getTimeTestingCheckpoints(chart: NatalChart): TimeTestingCheckpoint[] {
  const dasha = calculateVimshottariDasha(chart);
  const currentIdx = dasha.currentAntardashas.findIndex((a) => a.isCurrent);
  const startIdx = Math.max(0, currentIdx - 2);
  const windowAds = dasha.currentAntardashas.slice(startIdx, startIdx + 4);
  const todayIso = new Date().toISOString().slice(0, 10);

  return windowAds.map((ad) => {
    const p = chart.planets.find((pl) => pl.planet === ad.lord);
    const house = p?.houseVedic ?? 1;
    const isPast = ad.endDate < todayIso;
    const period = `${dasha.currentMahadasha.lord} → ${ad.lord}`;
    const theme =
      ad.lord === 'Rahu' || ad.lord === 'Ketu'
        ? `Sudden pivots, unconventional growth, or relocation themes (House ${house})`
        : ad.lord === 'Saturn'
          ? `Discipline, restructuring, and heavier responsibility in House ${house}`
          : ad.lord === 'Jupiter'
            ? `Expansion, mentorship, learning, and opportunities around House ${house}`
            : ad.lord === 'Venus'
              ? `Relationships, creative comfort, and financial focus around House ${house}`
              : `Active decisions, movement, and identity growth around House ${house}`;

    return {
      period,
      startDate: ad.startDate,
      endDate: ad.endDate,
      theme,
      promptQuestion: isPast
        ? `Did a clear shift around ${theme.toLowerCase()} happen between ${ad.startDate.slice(0, 7)} and ${ad.endDate.slice(0, 7)}?`
        : ad.isCurrent
          ? `Are you currently experiencing themes of ${theme.toLowerCase()}?`
          : `Upcoming window starting ${ad.startDate}: prepare for ${theme.toLowerCase()}.`,
      isCurrent: ad.isCurrent,
      isPast,
    };
  });
}
