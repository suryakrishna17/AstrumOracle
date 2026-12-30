import {
  Body,
  Ecliptic,
  EclipticGeoMoon,
  Equator,
  GeoVector,
  MakeTime,
  Observer,
  SiderealTime,
  SunPosition,
  e_tilt,
  type AstroTime,
} from 'astronomy-engine';
import type {
  AnnualProfection,
  AspectInfo,
  BirthInput,
  NatalChart,
  PlanetPosition,
  TransitHighlight,
  UpcomingTransitPeak,
  ZodiacElement,
  ZodiacModality,
} from './types.js';

export function isValidYmd(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 1800 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

export const TROPICAL_SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

export const VEDIC_SIGN_NAMES = [
  'Mesha',
  'Vrishabha',
  'Mithuna',
  'Karka',
  'Simha',
  'Kanya',
  'Tula',
  'Vrischika',
  'Dhanu',
  'Makara',
  'Kumbha',
  'Meena',
] as const;

export const SIGN_ELEMENTS: ZodiacElement[] = [
  'Fire', 'Earth', 'Air', 'Water',
  'Fire', 'Earth', 'Air', 'Water',
  'Fire', 'Earth', 'Air', 'Water',
];

export const SIGN_MODALITIES: ZodiacModality[] = [
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
];

export const NAKSHATRAS: Array<{ name: string; lord: string }> = [
  { name: 'Ashwini', lord: 'Ketu' },
  { name: 'Bharani', lord: 'Venus' },
  { name: 'Krittika', lord: 'Sun' },
  { name: 'Rohini', lord: 'Moon' },
  { name: 'Mrigashira', lord: 'Mars' },
  { name: 'Ardra', lord: 'Rahu' },
  { name: 'Punarvasu', lord: 'Jupiter' },
  { name: 'Pushya', lord: 'Saturn' },
  { name: 'Ashlesha', lord: 'Mercury' },
  { name: 'Magha', lord: 'Ketu' },
  { name: 'Purva Phalguni', lord: 'Venus' },
  { name: 'Uttara Phalguni', lord: 'Sun' },
  { name: 'Hasta', lord: 'Moon' },
  { name: 'Chitra', lord: 'Mars' },
  { name: 'Swati', lord: 'Rahu' },
  { name: 'Vishakha', lord: 'Jupiter' },
  { name: 'Anuradha', lord: 'Saturn' },
  { name: 'Jyeshtha', lord: 'Mercury' },
  { name: 'Mula', lord: 'Ketu' },
  { name: 'Purva Ashadha', lord: 'Venus' },
  { name: 'Uttara Ashadha', lord: 'Sun' },
  { name: 'Shravana', lord: 'Moon' },
  { name: 'Dhanishta', lord: 'Mars' },
  { name: 'Shatabhisha', lord: 'Rahu' },
  { name: 'Purva Bhadrapada', lord: 'Jupiter' },
  { name: 'Uttara Bhadrapada', lord: 'Saturn' },
  { name: 'Revati', lord: 'Mercury' },
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function normalizeDeg(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function shortestAngleDiff(a: number, b: number): number {
  const diff = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Converts local civil date/time + timezone offset into a UTC Date.
 */
export function birthInputToUtcDate(input: BirthInput): Date {
  const [year, month, day] = input.date.split('-').map(Number);
  const [hour, minute] = input.time.split(':').map(Number);
  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, 0) -
    input.timezoneOffsetHours * 3600 * 1000;
  return new Date(utcMs);
}

/**
 * Sidereal Ayanamsa with nutation in longitude (dpsi/3600).
 * Supports True Lahiri (Chitra Paksha), KP (Krishnamurti), and B.V. Raman.
 */
export function calculateLahiriAyanamsa(
  astroTime: AstroTime,
  ayanamsaType: 'lahiri' | 'kp' | 'raman' = 'lahiri',
): number {
  const julianCenturiesFromJ2000 = astroTime.tt / 36525;
  const nutationDeg = e_tilt(astroTime).dpsi / 3600;
  const baseAtJ2000 =
    ayanamsaType === 'kp'
      ? 23.758055
      : ayanamsaType === 'raman'
        ? 22.41667
        : 23.85305;
  const meanAyanamsa = baseAtJ2000 + julianCenturiesFromJ2000 * 1.39697128;
  return meanAyanamsa + nutationDeg;
}

/**
 * Computes Sripati (Bhava Chalit) house start sandhis in sidereal longitude.
 */
export function calculateSripatiBhavaCusps(
  ascSidereal: number,
  mcSidereal: number,
): number[] {
  const c1 = normalizeDeg(ascSidereal);
  const c10 = normalizeDeg(mcSidereal);
  const c4 = normalizeDeg(c10 + 180);
  const c7 = normalizeDeg(c1 + 180);

  const q1Span = normalizeDeg(c4 - c1); // Q1 arc ASC -> IC
  const q2Span = normalizeDeg(c7 - c4); // Q2 arc IC -> DSC

  const bhavaMidpoints = [
    c1,
    normalizeDeg(c1 + q1Span / 3),
    normalizeDeg(c1 + (2 * q1Span) / 3),
    c4,
    normalizeDeg(c4 + q2Span / 3),
    normalizeDeg(c4 + (2 * q2Span) / 3),
    c7,
    normalizeDeg(c7 + q1Span / 3),
    normalizeDeg(c7 + (2 * q1Span) / 3),
    c10,
    normalizeDeg(c10 + q2Span / 3),
    normalizeDeg(c10 + (2 * q2Span) / 3),
  ];

  // Sandhi (start boundary of house i) sits halfway between midpoint(i-1) and midpoint(i)
  return bhavaMidpoints.map((mid, i) => {
    const prev = bhavaMidpoints[(i + 11) % 12];
    const halfArc = normalizeDeg(mid - prev) / 2;
    return Number(normalizeDeg(prev + halfArc).toFixed(2));
  });
}

export function getNakshatraInfo(siderealLon: number): {
  nakshatra: string;
  pada: number;
  lord: string;
} {
  const lon = normalizeDeg(siderealLon);
  const nakSize = 360 / 27; // 13.333333°
  const idx = Math.min(26, Math.floor(lon / nakSize));
  const posInNak = lon - idx * nakSize;
  const pada = Math.min(4, Math.floor(posInNak / (nakSize / 4)) + 1);
  return {
    nakshatra: NAKSHATRAS[idx].name,
    pada,
    lord: NAKSHATRAS[idx].lord,
  };
}

export function calculateAscendantAndMC(
  astroTime: AstroTime,
  latitudeDeg: number,
  longitudeDeg: number,
): { ascendant: number; midheaven: number } {
  const gmstHours = SiderealTime(astroTime);
  const ramcDeg = normalizeDeg(gmstHours * 15 + longitudeDeg);
  const ramcRad = ramcDeg * DEG2RAD;
  const epsRad = e_tilt(astroTime).tobl * DEG2RAD;
  const latRad = latitudeDeg * DEG2RAD;

  const mcRad = Math.atan2(Math.sin(ramcRad), Math.cos(ramcRad) * Math.cos(epsRad));
  const midheaven = normalizeDeg(mcRad * RAD2DEG);

  const ascY = Math.cos(ramcRad);
  const ascX = -(Math.sin(ramcRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad));
  const ascendant = normalizeDeg(Math.atan2(ascY, ascX) * RAD2DEG);

  return { ascendant, midheaven };
}

/**
 * Mean Lunar North Node (Rahu) — standard in AstroSage, JHora & traditional Jyotish.
 */
function getMeanNorthNodeLongitude(astroTime: AstroTime): number {
  const T = astroTime.tt / 36525;
  return normalizeDeg(
    125.0445479 -
      1934.1362891 * T +
      0.0020754 * T * T +
      (T * T * T) / 467441,
  );
}

/**
 * True Lunar North Node (Rahu) using Meeus Ch. 47 perturbation terms.
 */
function getTrueNorthNodeLongitude(astroTime: AstroTime): number {
  const meanOmega = getMeanNorthNodeLongitude(astroTime);
  const T = astroTime.tt / 36525;

  const D = (297.8501921 + 445267.1114034 * T) * DEG2RAD;
  const M = (357.5291092 + 35999.0502909 * T) * DEG2RAD;
  const Mp = (134.9633964 + 477198.8675055 * T) * DEG2RAD;
  const F = (93.272095 + 483202.0175233 * T) * DEG2RAD;

  const correction =
    -1.4979 * Math.sin(2 * (D - F)) -
    0.15 * Math.sin(M) -
    0.1226 * Math.sin(2 * D) +
    0.1176 * Math.sin(2 * F) -
    0.0801 * Math.sin(2 * (Mp - F));

  return normalizeDeg(meanOmega + correction);
}

/**
 * Iterative Placidus house cusps (falls back to Porphyry above 66° latitude).
 */
export function calculatePlacidusCusps(
  astroTime: AstroTime,
  latitudeDeg: number,
  longitudeDeg: number,
): number[] {
  const { ascendant, midheaven } = calculateAscendantAndMC(
    astroTime,
    latitudeDeg,
    longitudeDeg,
  );
  const gmstHours = SiderealTime(astroTime);
  const ramc = normalizeDeg(gmstHours * 15 + longitudeDeg);
  const eps = e_tilt(astroTime).tobl * DEG2RAD;
  const lat = latitudeDeg * DEG2RAD;

  const ic = normalizeDeg(midheaven + 180);
  const dsc = normalizeDeg(ascendant + 180);

  if (Math.abs(latitudeDeg) >= 66) {
    // Porphyry fallback for polar latitudes
    const q1 = normalizeDeg(ascendant - midheaven);
    const q2 = normalizeDeg(ic - ascendant);
    const cusps = [
      ascendant,
      normalizeDeg(ascendant + q2 / 3),
      normalizeDeg(ascendant + (2 * q2) / 3),
      ic,
      normalizeDeg(ic + q1 / 3),
      normalizeDeg(ic + (2 * q1) / 3),
      dsc,
      normalizeDeg(dsc + q2 / 3),
      normalizeDeg(dsc + (2 * q2) / 3),
      midheaven,
      normalizeDeg(midheaven + q1 / 3),
      normalizeDeg(midheaven + (2 * q1) / 3),
    ];
    return cusps.map((c) => Number(c.toFixed(2)));
  }

  const solveCusp = (f: number, isEasternUpper: boolean): number => {
    const baseRa = isEasternUpper ? ramc + f * 90 : ramc + 180 - f * 90;
    let ra = normalizeDeg(baseRa);
    for (let iter = 0; iter < 12; iter++) {
      const sinRa = Math.sin(ra * DEG2RAD);
      const decl = Math.atan(Math.tan(eps) * sinRa);
      const adArg = Math.max(-0.999, Math.min(0.999, Math.tan(lat) * Math.tan(decl)));
      const ad = Math.asin(adArg) * RAD2DEG;
      ra = isEasternUpper
        ? normalizeDeg(ramc + f * (90 + ad))
        : normalizeDeg(ramc + 180 - f * (90 - ad));
    }
    const raRad = ra * DEG2RAD;
    const lon = Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps));
    return normalizeDeg(lon * RAD2DEG);
  };

  // Houses 11, 12 (between MC and ASC), Houses 2, 3 (opposite 8, 9)
  const cusp11 = solveCusp(1 / 3, true);
  const cusp12 = solveCusp(2 / 3, true);
  const cusp2 = normalizeDeg(solveCusp(2 / 3, false) + 180);
  const cusp3 = normalizeDeg(solveCusp(1 / 3, false) + 180);

  return [
    ascendant,
    cusp2,
    cusp3,
    ic,
    normalizeDeg(cusp11 + 180),
    normalizeDeg(cusp12 + 180),
    dsc,
    normalizeDeg(cusp2 + 180),
    normalizeDeg(cusp3 + 180),
    midheaven,
    cusp11,
    cusp12,
  ].map((c) => Number(c.toFixed(2)));
}

function getPlacidusHouseForLon(lon: number, cusps: number[]): number {
  const target = normalizeDeg(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    if (start <= end) {
      if (target >= start && target < end) return i + 1;
    } else {
      if (target >= start || target < end) return i + 1;
    }
  }
  return 1;
}

const SIGN_RULERS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

const EXALTATION_SIGN: Record<string, number> = {
  Sun: 0, // Aries
  Moon: 1, // Taurus
  Mercury: 5, // Virgo
  Venus: 11, // Pisces
  Mars: 9, // Capricorn
  Jupiter: 3, // Cancer
  Saturn: 6, // Libra
};

const DEBILITATION_SIGN: Record<string, number> = {
  Sun: 6, // Libra
  Moon: 7, // Scorpio
  Mercury: 11, // Pisces
  Venus: 5, // Virgo
  Mars: 3, // Cancer
  Jupiter: 9, // Capricorn
  Saturn: 0, // Aries
};

const COMBUST_ORB: Record<string, number> = {
  Moon: 12,
  Mercury: 14,
  Venus: 10,
  Mars: 17,
  Jupiter: 11,
  Saturn: 15,
};

function getPlanetaryDignity(
  planet: string,
  sidSignIdx: number,
): PlanetPosition['dignity'] {
  if (EXALTATION_SIGN[planet] === sidSignIdx) return 'Exalted';
  if (DEBILITATION_SIGN[planet] === sidSignIdx) return 'Debilitated';
  if (SIGN_RULERS[sidSignIdx] === planet) return 'Own Sign';
  return 'Neutral';
}

export function calculateAnnualProfection(
  birthUtc: Date,
  targetDate: Date,
  ascSignIdxW: number,
): AnnualProfection {
  let age = targetDate.getUTCFullYear() - birthUtc.getUTCFullYear();
  const mDiff = targetDate.getUTCMonth() - birthUtc.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && targetDate.getUTCDate() < birthUtc.getUTCDate())) {
    age -= 1;
  }
  age = Math.max(0, age);
  const house = (age % 12) + 1;
  const signIdx = (ascSignIdxW + house - 1) % 12;
  return {
    age,
    house,
    sign: TROPICAL_SIGNS[signIdx],
    timeLord: SIGN_RULERS[signIdx],
  };
}

function getBodyTropicalLongitude(
  name: string,
  body: Body | null,
  astroTime: AstroTime,
  nodeType: 'mean' | 'true' = 'mean',
  topocentricObserver?: Observer,
): number {
  if (name === 'Sun') return normalizeDeg(SunPosition(astroTime).elon);
  if (name === 'Moon') {
    if (topocentricObserver) {
      const eq = Equator(Body.Moon, astroTime, topocentricObserver, true, true);
      const raRad = eq.ra * 15 * DEG2RAD;
      const decRad = eq.dec * DEG2RAD;
      const epsRad = e_tilt(astroTime).tobl * DEG2RAD;
      const y = Math.sin(raRad) * Math.cos(epsRad) + Math.tan(decRad) * Math.sin(epsRad);
      const x = Math.cos(raRad);
      return normalizeDeg(Math.atan2(y, x) * RAD2DEG);
    }
    return normalizeDeg(EclipticGeoMoon(astroTime).lon);
  }
  if (name === 'Rahu / North Node') {
    return nodeType === 'true'
      ? getTrueNorthNodeLongitude(astroTime)
      : getMeanNorthNodeLongitude(astroTime);
  }
  if (name === 'Ketu / South Node') {
    const rahu =
      nodeType === 'true'
        ? getTrueNorthNodeLongitude(astroTime)
        : getMeanNorthNodeLongitude(astroTime);
    return normalizeDeg(rahu + 180);
  }
  if (!body) throw new Error(`Unsupported body: ${name}`);
  return normalizeDeg(Ecliptic(GeoVector(body, astroTime, true)).elon);
}

function isRetrograde(
  name: string,
  body: Body | null,
  utcDate: Date,
  nodeType: 'mean' | 'true' = 'mean',
): boolean {
  if (name === 'Sun' || name === 'Moon') return false;
  if (name === 'Rahu / North Node' || name === 'Ketu / South Node') return true;
  const t1 = MakeTime(new Date(utcDate.getTime() - 12 * 3600 * 1000));
  const t2 = MakeTime(new Date(utcDate.getTime() + 12 * 3600 * 1000));
  const l1 = getBodyTropicalLongitude(name, body, t1, nodeType);
  const l2 = getBodyTropicalLongitude(name, body, t2, nodeType);
  let diff = l2 - l1;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff < 0;
}

const TRACKED_BODIES: Array<{ name: string; symbol: string; body: Body | null }> = [
  { name: 'Sun', symbol: '☉', body: Body.Sun },
  { name: 'Moon', symbol: '☽', body: Body.Moon },
  { name: 'Mercury', symbol: '☿', body: Body.Mercury },
  { name: 'Venus', symbol: '♀', body: Body.Venus },
  { name: 'Mars', symbol: '♂', body: Body.Mars },
  { name: 'Jupiter', symbol: '♃', body: Body.Jupiter },
  { name: 'Saturn', symbol: '♄', body: Body.Saturn },
  { name: 'Uranus', symbol: '♅', body: Body.Uranus },
  { name: 'Neptune', symbol: '♆', body: Body.Neptune },
  { name: 'Pluto', symbol: '♇', body: Body.Pluto },
  { name: 'Rahu / North Node', symbol: '☊', body: null },
  { name: 'Ketu / South Node', symbol: '☋', body: null },
];

const ASPECT_RULES: Array<{
  name: AspectInfo['aspectName'];
  angle: number;
  maxOrb: number;
  harmony: AspectInfo['harmony'];
}> = [
  { name: 'Conjunction', angle: 0, maxOrb: 8, harmony: 'intense' },
  { name: 'Sextile', angle: 60, maxOrb: 5, harmony: 'harmonious' },
  { name: 'Square', angle: 90, maxOrb: 7, harmony: 'challenging' },
  { name: 'Trine', angle: 120, maxOrb: 7, harmony: 'harmonious' },
  { name: 'Opposition', angle: 180, maxOrb: 8, harmony: 'challenging' },
];

function computeAspects(planets: PlanetPosition[]): AspectInfo[] {
  const core = planets.filter((p) => !p.planet.includes('Ketu'));
  const aspects: AspectInfo[] = [];

  for (let i = 0; i < core.length; i++) {
    for (let j = i + 1; j < core.length; j++) {
      const a = core[i];
      const b = core[j];
      const diff = shortestAngleDiff(a.tropicalLongitude, b.tropicalLongitude);
      for (const rule of ASPECT_RULES) {
        const orb = Math.abs(diff - rule.angle);
        if (orb <= rule.maxOrb) {
          aspects.push({
            planetA: a.planet,
            planetB: b.planet,
            aspectName: rule.name,
            angle: rule.angle,
            orb: Number(orb.toFixed(2)),
            harmony: rule.harmony,
          });
          break;
        }
      }
    }
  }

  return aspects.sort((a, b) => a.orb - b.orb);
}

function computeCurrentTransits(
  natalPlanets: PlanetPosition[],
  nowDate: Date = new Date(),
): TransitHighlight[] {
  const nowTime = MakeTime(nowDate);
  const transitBodies = TRACKED_BODIES.slice(0, 10);
  const natalCore = natalPlanets.slice(0, 7); // Sun..Saturn
  const highlights: TransitHighlight[] = [];

  for (const tb of transitBodies) {
    const tLon = getBodyTropicalLongitude(tb.name, tb.body, nowTime);
    const tSign = TROPICAL_SIGNS[Math.floor(tLon / 30) % 12];
    for (const np of natalCore) {
      const diff = shortestAngleDiff(tLon, np.tropicalLongitude);
      for (const rule of ASPECT_RULES) {
        const orb = Math.abs(diff - rule.angle);
        if (orb <= 3.0) {
          highlights.push({
            transitPlanet: tb.name,
            natalPlanet: np.planet,
            aspectName: rule.name,
            orb: Number(orb.toFixed(2)),
            transitSign: tSign,
            natalSign: np.tropicalSign,
          });
          break;
        }
      }
    }
  }

  return highlights.sort((a, b) => a.orb - b.orb).slice(0, 8);
}

/**
 * Scans forward over the next `days` days to find exact transit peak dates (local min orb <= 1.0°).
 */
export function calculateUpcomingTransits(
  natalPlanets: PlanetPosition[],
  fromDate: Date = new Date(),
  days: number = 90,
): UpcomingTransitPeak[] {
  const transitBodies = TRACKED_BODIES.slice(0, 8).filter((b) => b.name !== 'Moon');
  const natalCore = natalPlanets.slice(0, 7);
  const dayMs = 24 * 3600 * 1000;
  const peaks: UpcomingTransitPeak[] = [];

  for (const tb of transitBodies) {
    // Sample daily longitudes
    const lons: number[] = [];
    for (let d = 0; d <= days; d++) {
      const t = MakeTime(new Date(fromDate.getTime() + d * dayMs));
      lons.push(getBodyTropicalLongitude(tb.name, tb.body, t));
    }

    for (const np of natalCore) {
      for (const rule of ASPECT_RULES) {
        for (let d = 1; d < days; d++) {
          const orbPrev = Math.abs(shortestAngleDiff(lons[d - 1], np.tropicalLongitude) - rule.angle);
          const orbCurr = Math.abs(shortestAngleDiff(lons[d], np.tropicalLongitude) - rule.angle);
          const orbNext = Math.abs(shortestAngleDiff(lons[d + 1], np.tropicalLongitude) - rule.angle);
          if (orbCurr <= 1.0 && orbCurr <= orbPrev && orbCurr <= orbNext) {
            const peakDate = new Date(fromDate.getTime() + d * dayMs)
              .toISOString()
              .slice(0, 10);
            peaks.push({
              peakDate,
              transitPlanet: tb.name,
              natalPlanet: np.planet,
              aspectName: rule.name,
              exactOrb: Number(orbCurr.toFixed(2)),
              transitSign: TROPICAL_SIGNS[Math.floor(lons[d] / 30) % 12],
              natalHouseWestern: np.houseWestern,
              natalHouseVedic: np.houseVedic,
            });
          }
        }
      }
    }
  }

  return peaks
    .sort((a, b) => a.peakDate.localeCompare(b.peakDate))
    .slice(0, 12);
}

export function calculateNatalChart(
  input: BirthInput,
  transitDate: Date = new Date(),
): NatalChart {
  const utcDate = birthInputToUtcDate(input);
  const astroTime = MakeTime(utcDate);
  const ayanamsaType = input.ayanamsaType ?? 'lahiri';
  const ayanamsa = calculateLahiriAyanamsa(astroTime, ayanamsaType);

  const { ascendant, midheaven } = calculateAscendantAndMC(
    astroTime,
    input.latitude,
    input.longitude,
  );
  const placidusCusps = calculatePlacidusCusps(
    astroTime,
    input.latitude,
    input.longitude,
  );

  const ascSignIdxW = Math.floor(ascendant / 30) % 12;
  const ascSidereal = normalizeDeg(ascendant - ayanamsa);
  const mcSidereal = normalizeDeg(midheaven - ayanamsa);
  const bhavaChalitCusps = calculateSripatiBhavaCusps(ascSidereal, mcSidereal);
  const ascSignIdxV = Math.floor(ascSidereal / 30) % 12;
  const ascNak = getNakshatraInfo(ascSidereal);

  const mcSignIdxW = Math.floor(midheaven / 30) % 12;
  const sunTropLon = getBodyTropicalLongitude('Sun', Body.Sun, astroTime);

  const elementBalance: Record<ZodiacElement, number> = {
    Fire: 0,
    Earth: 0,
    Air: 0,
    Water: 0,
  };
  const modalityBalance: Record<ZodiacModality, number> = {
    Cardinal: 0,
    Fixed: 0,
    Mutable: 0,
  };

  const nodeType = input.nodeType ?? 'mean';
  const topocentricObserver = input.topocentricMoon
    ? new Observer(input.latitude, input.longitude, 0)
    : undefined;
  const planets: PlanetPosition[] = TRACKED_BODIES.map((tb) => {
    const tropLon = getBodyTropicalLongitude(
      tb.name,
      tb.body,
      astroTime,
      nodeType,
      tb.name === 'Moon' ? topocentricObserver : undefined,
    );
    const sidLon = normalizeDeg(tropLon - ayanamsa);

    const tropSignIdx = Math.floor(tropLon / 30) % 12;
    const sidSignIdx = Math.floor(sidLon / 30) % 12;
    const nak = getNakshatraInfo(sidLon);

    // Whole-Sign Houses for Western/Vedic, plus Placidus and Sripati Bhava Chalit
    const houseWestern = ((tropSignIdx - ascSignIdxW + 12) % 12) + 1;
    const housePlacidus = getPlacidusHouseForLon(tropLon, placidusCusps);
    const houseVedic = ((sidSignIdx - ascSignIdxV + 12) % 12) + 1;
    const houseBhavaChalit = getPlacidusHouseForLon(sidLon, bhavaChalitCusps);
    const combustOrb = COMBUST_ORB[tb.name];
    const combust =
      typeof combustOrb === 'number' &&
      shortestAngleDiff(tropLon, sunTropLon) <= combustOrb;

    if (!tb.name.includes('Node')) {
      elementBalance[SIGN_ELEMENTS[tropSignIdx]] += 1;
      modalityBalance[SIGN_MODALITIES[tropSignIdx]] += 1;
    }

    return {
      planet: tb.name,
      symbol: tb.symbol,
      tropicalLongitude: Number(tropLon.toFixed(2)),
      siderealLongitude: Number(sidLon.toFixed(2)),
      tropicalSign: TROPICAL_SIGNS[tropSignIdx],
      tropicalSignIndex: tropSignIdx,
      tropicalDegree: Number((tropLon % 30).toFixed(2)),
      siderealSign: TROPICAL_SIGNS[sidSignIdx],
      siderealSignIndex: sidSignIdx,
      siderealDegree: Number((sidLon % 30).toFixed(2)),
      vedicSignName: VEDIC_SIGN_NAMES[sidSignIdx],
      nakshatra: nak.nakshatra,
      nakshatraPada: nak.pada,
      nakshatraLord: nak.lord,
      houseWestern,
      housePlacidus,
      houseVedic,
      houseBhavaChalit,
      retrograde: isRetrograde(tb.name, tb.body, utcDate, nodeType),
      dignity: getPlanetaryDignity(tb.name, sidSignIdx),
      combust,
    };
  });

  return {
    input,
    utcIso: utcDate.toISOString(),
    ayanamsa: Number(ayanamsa.toFixed(4)),
    ayanamsaType,
    ascendantTropical: Number(ascendant.toFixed(2)),
    ascendantSidereal: Number(ascSidereal.toFixed(2)),
    ascendantSignWestern: TROPICAL_SIGNS[ascSignIdxW],
    ascendantDegreeWestern: Number((ascendant % 30).toFixed(2)),
    ascendantSignVedic: TROPICAL_SIGNS[ascSignIdxV],
    ascendantVedicName: VEDIC_SIGN_NAMES[ascSignIdxV],
    ascendantDegreeVedic: Number((ascSidereal % 30).toFixed(2)),
    ascendantNakshatra: ascNak.nakshatra,
    ascendantPada: ascNak.pada,
    midheavenTropical: Number(midheaven.toFixed(2)),
    midheavenSignWestern: TROPICAL_SIGNS[mcSignIdxW],
    midheavenDegreeWestern: Number((midheaven % 30).toFixed(2)),
    placidusCusps,
    bhavaChalitCusps,
    annualProfection: calculateAnnualProfection(utcDate, transitDate, ascSignIdxW),
    planets,
    aspects: computeAspects(planets),
    transits: computeCurrentTransits(planets, transitDate),
    upcomingTransits: calculateUpcomingTransits(planets, transitDate, 90),
    elementBalance,
    modalityBalance,
  };
}

export function formatDegree(deg: number): string {
  const whole = Math.floor(deg);
  const mins = Math.round((deg - whole) * 60);
  if (mins === 60) return `${whole + 1}°00'`;
  return `${whole}°${String(mins).padStart(2, '0')}'`;
}
