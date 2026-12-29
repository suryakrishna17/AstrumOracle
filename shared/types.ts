export type AstrologyTradition = 'western' | 'vedic';

export type ZodiacElement = 'Fire' | 'Earth' | 'Air' | 'Water';
export type ZodiacModality = 'Cardinal' | 'Fixed' | 'Mutable';

export interface BirthInput {
  id?: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  city: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number; // e.g., 5.5 for IST
  nodeType?: 'mean' | 'true';
  ayanamsaType?: 'lahiri' | 'kp' | 'raman';
  topocentricMoon?: boolean;
}

export interface PlanetPosition {
  planet: string;
  symbol: string;
  tropicalLongitude: number; // 0..360
  siderealLongitude: number; // 0..360 (Lahiri)
  tropicalSign: string;
  tropicalSignIndex: number;
  tropicalDegree: number; // 0..30
  siderealSign: string;
  siderealSignIndex: number;
  siderealDegree: number;
  vedicSignName: string;
  nakshatra: string;
  nakshatraPada: number;
  nakshatraLord: string;
  houseWestern: number; // 1..12 Whole Sign
  housePlacidus: number; // 1..12 Placidus
  houseVedic: number; // 1..12 Rashi Bhava
  houseBhavaChalit: number; // 1..12 Sripati Bhava Chalit
  retrograde: boolean;
  dignity: 'Exalted' | 'Own Sign' | 'Debilitated' | 'Neutral';
  combust: boolean;
}

export interface AspectInfo {
  planetA: string;
  planetB: string;
  aspectName: 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition';
  angle: number;
  orb: number;
  harmony: 'harmonious' | 'challenging' | 'intense';
}

export interface TransitHighlight {
  transitPlanet: string;
  natalPlanet: string;
  aspectName: string;
  orb: number;
  transitSign: string;
  natalSign: string;
}

export interface DashaPeriod {
  lord: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  years: number;
  isCurrent: boolean;
}

export interface UpcomingTransitPeak {
  peakDate: string; // YYYY-MM-DD
  transitPlanet: string;
  natalPlanet: string;
  aspectName: string;
  exactOrb: number;
  transitSign: string;
  natalHouseWestern: number;
  natalHouseVedic: number;
}

export interface AnnualProfection {
  age: number;
  house: number;
  sign: string;
  timeLord: string;
}

export interface GocharaTransit {
  planet: string;
  currentSign: string;
  houseFromMoon: number;
  houseFromLagna: number;
  favorable: boolean;
  bindus?: number;
  note: string;
}

export interface MuhurtaWindow {
  name: string;
  startTime: string;
  endTime: string;
  quality: 'Auspicious' | 'Neutral' | 'Inauspicious';
  note: string;
}

export interface ChoghadiyaSlot {
  name: 'Amrit' | 'Shubh' | 'Labh' | 'Char' | 'Rog' | 'Kaal' | 'Udveg';
  startTime: string;
  endTime: string;
  favorable: boolean;
}

export interface DailyMuhurtaSummary {
  sunrise: string;
  sunset: string;
  moonPhaseName: string;
  moonIlluminationPct: number;
  rahuKaal: MuhurtaWindow;
  yamaganda: MuhurtaWindow;
  gulikaKaal: MuhurtaWindow;
  abhijitMuhurta: MuhurtaWindow;
  choghadiyaDay: ChoghadiyaSlot[];
}

export interface ShadbalaItem {
  planet: string;
  sthanaBala: number;
  digBala: number;
  kalaBala: number;
  chestaBala: number;
  naisargikaBala: number;
  drikBala: number;
  totalRupas: number;
  requiredRupas: number;
  percentage: number;
  status: 'Strong' | 'Balanced' | 'Needs Support';
}

export interface MonthlyCalendarDay {
  date: string;
  dayLabel: string;
  taraName: string;
  taraQuality: 'Auspicious' | 'Mixed' | 'Caution';
  moonSign: string;
  moonHouseFromMoon: number;
  moonBindus: number;
  exactPeaks: string[];
  dayRating: 'Golden' | 'Balanced' | 'Mindful';
  summary: string;
}

export interface TimeTestingCheckpoint {
  period: string;
  startDate: string;
  endDate: string;
  theme: string;
  promptQuestion: string;
  isCurrent: boolean;
  isPast: boolean;
}

export interface AshtakavargaTable {
  signs: string[];
  planets: Record<string, number[]>; // 12 values (Aries..Pisces)
  sarvashtakavarga: number[]; // 12 totals summing to 337
}

export interface VarshaphalResult {
  year: number;
  completedYears: number;
  solarReturnLocalIso: string;
  varshaLagnaSign: string;
  varshaLagnaVedic: string;
  munthaSign: string;
  munthaVedic: string;
  munthaHouse: number;
  chart: DivisionalChart;
  muddaDashas: DashaPeriod[];
}

export interface VedicYoga {
  name: string;
  planets: string[];
  effect: string;
}

export interface VimshottariSummary {
  birthNakshatra: string;
  birthNakshatraLord: string;
  balanceYearsAtBirth: number;
  currentMahadasha: DashaPeriod;
  currentAntardasha: DashaPeriod;
  currentPratyantardasha: DashaPeriod;
  mahadashas: DashaPeriod[];
  currentAntardashas: DashaPeriod[];
  currentPratyantardashas: DashaPeriod[];
}

export interface YoginiDashaPeriod {
  yogini: string;
  lord: string;
  startDate: string;
  endDate: string;
  years: number;
  isCurrent: boolean;
  theme: string;
}

export interface YoginiSummary {
  currentYogini: YoginiDashaPeriod;
  sequence: YoginiDashaPeriod[];
}

export interface DivisionalPlacement {
  planet: string;
  symbol: string;
  signIndex: number;
  signName: string;
  vedicSignName: string;
  house: number;
  retrograde: boolean;
}

export interface DivisionalChart {
  division: 'D1' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12' | 'SR';
  label: string;
  ascendantSignIndex: number;
  ascendantSignName: string;
  ascendantVedicName: string;
  placements: DivisionalPlacement[];
}

export interface PanchangInfo {
  dateIso: string;
  vara: string;
  varaLord: string;
  tithiNumber: number;
  tithiName: string;
  tithiEndsAt: string;
  paksha: 'Shukla' | 'Krishna';
  nakshatra: string;
  nakshatraPada: number;
  nakshatraEndsAt: string;
  yoga: string;
  yogaEndsAt: string;
  karana: string;
}

export interface AshtakootaItem {
  name: string;
  maxPoints: number;
  points: number;
  personA: string;
  personB: string;
  note: string;
}

export interface KundliMilanResult {
  totalPoints: number;
  maxPoints: 36;
  verdict: string;
  kootas: AshtakootaItem[];
  mangalDoshaA: { hasDosha: boolean; rawDosha?: boolean; cancelled?: boolean; house: number; reason: string };
  mangalDoshaB: { hasDosha: boolean; rawDosha?: boolean; cancelled?: boolean; house: number; reason: string };
}

export interface NatalChart {
  input: BirthInput;
  utcIso: string;
  ayanamsa: number;
  ayanamsaType: 'lahiri' | 'kp' | 'raman';
  ascendantTropical: number;
  ascendantSidereal: number;
  ascendantSignWestern: string;
  ascendantDegreeWestern: number;
  ascendantSignVedic: string;
  ascendantVedicName: string;
  ascendantDegreeVedic: number;
  ascendantNakshatra: string;
  ascendantPada: number;
  midheavenTropical: number;
  midheavenSignWestern: string;
  midheavenDegreeWestern: number;
  placidusCusps: number[];
  bhavaChalitCusps: number[];
  annualProfection: AnnualProfection;
  planets: PlanetPosition[];
  aspects: AspectInfo[];
  transits: TransitHighlight[];
  upcomingTransits: UpcomingTransitPeak[];
  elementBalance: Record<ZodiacElement, number>;
  modalityBalance: Record<ZodiacModality, number>;
}

export type TarotArcana = 'Major' | 'Wands' | 'Cups' | 'Swords' | 'Pentacles';
export type SpreadType = 'daily' | 'three-card' | 'celtic-cross';

export interface TarotCard {
  id: string;
  number: number;
  name: string;
  arcana: TarotArcana;
  element: ZodiacElement;
  astrology: string; // e.g., "Uranus / Aquarius", "Mars in Aries"
  keywordsUpright: string[];
  keywordsReversed: string[];
  meaningUpright: string;
  meaningReversed: string;
  synthesisPromptHint: string;
}

export interface DrawnTarotCard {
  card: TarotCard;
  positionIndex: number;
  positionName: string;
  positionMeaning: string;
  reversed: boolean;
}

export interface AiConfig {
  provider: 'auto' | 'gemini' | 'openai-compatible' | 'workers-ai' | 'local';
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

export interface ForecastContext {
  horizon: 'daily' | 'monthly';
  startDate: string;
  endDate: string;
  panchang: PanchangInfo;
  taraBala: { number: number; name: string; quality: 'Auspicious' | 'Mixed' | 'Caution' };
  moonTransitSign: string;
  moonHouseFromAsc: number;
  moonHouseFromMoon: number;
  activeDashaLine: string;
  upcomingPeaks: UpcomingTransitPeak[];
  activeSubPeriods: DashaPeriod[];
}

export interface OracleReadingRequest {
  mode: 'natal' | 'tarot' | 'synthesis' | 'milan' | 'daily' | 'monthly' | 'numerology' | 'chat';
  tradition: AstrologyTradition;
  chart?: NatalChart;
  partnerChart?: NatalChart;
  milanResult?: KundliMilanResult;
  forecastContext?: ForecastContext;
  spreadType?: SpreadType;
  cards?: DrawnTarotCard[];
  question?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  aiConfig?: AiConfig;
  stream?: boolean;
}

export interface OracleReadingResponse {
  content: string;
  engine: 'gemini' | 'openai-compatible' | 'cloudflare-workers-ai' | 'local-celestial';
  modelUsed: string;
  resonances?: string[];
}

export interface JournalEntry {
  id: string;
  createdAt: string;
  title: string;
  mode: 'natal' | 'tarot' | 'synthesis' | 'milan' | 'daily' | 'monthly' | 'numerology' | 'chat';
  tradition: AstrologyTradition;
  profileName?: string;
  question?: string;
  spreadType?: SpreadType;
  cards?: Array<{ name: string; reversed: boolean; positionName: string }>;
  reading: string;
  engine: string;
  notes?: string;
}

export interface LoShuPlane {
  name: string;
  digits: [number, number, number];
  complete: boolean;
  meaning: string;
}

export interface NumerologyNameAnalysis {
  rawName: string;
  chaldeanCompound: number;
  chaldeanRoot: number;
  pythagoreanExpression: number;
  pythagoreanRoot: number;
  soulUrge: number;
  personality: number;
  harmonyVerdict: 'Strong Harmony' | 'Neutral' | 'Needs Adjustment';
  harmonyNote: string;
}

export interface NumerologyProfile {
  name: string;
  date: string;
  driverNumber: number; // Mulank (1-9)
  lifePathNumber: number; // Bhagyank (can be 11/22/33 or 1-9)
  lifePathRoot: number; // 1-9 reduced
  driverRuler: string;
  lifePathRuler: string;
  driverTrait: string;
  lifePathStory: string;
  nameAnalysis: NumerologyNameAnalysis;
  loShuCounts: Record<number, number>;
  missingNumbers: Array<{ digit: number; impact: string; practicalRemedy: string }>;
  planes: LoShuPlane[];
  personalYear: number;
  personalMonth: number;
  personalDay: number;
  personalYearSummary: string;
  monthByMonth: Array<{ monthLabel: string; number: number; theme: string }>;
  lifeGuidance: {
    careerAndJob: string;
    loveAndRelationships: string;
    educationAndSkills: string;
    moneyAndDecisions: string;
  };
  compatibility: {
    friendly: number[];
    neutral: number[];
    avoid: number[];
    luckyColors: string[];
    luckyDays: string[];
  };
}
