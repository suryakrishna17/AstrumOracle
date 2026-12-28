import type {
  AshtakavargaTable,
  AstrologyTradition,
  DivisionalChart,
  NatalChart,
  PlanetPosition,
} from './types.js';
import {
  calculateGochara,
  calculateVarshaphal,
  calculateVimshottariDasha,
  detectVedicYogas,
} from './vedicEngine.js';

export const HOUSE_PLAIN_NAMES: Record<number, string> = {
  1: 'Identity, Confidence & Physical Vitality',
  2: 'Money, Savings & Communication Style',
  3: 'Courage, Skills, Siblings & Short Trips',
  4: 'Home, Mother, Emotional Peace & Comfort',
  5: 'Creativity, Romance, Study & Intelligence',
  6: 'Daily Work, Health Habits & Overcoming Obstacles',
  7: 'Marriage, Partnerships & Public Collaborations',
  8: 'Deep Transformation, Research & Shared Finances',
  9: 'Higher Learning, Luck, Travel & Mentors',
  10: 'Career, Ambition, Status & Public Reputation',
  11: 'Income Gains, Networks & Big Dreams',
  12: 'Solitude, Foreign Lands, Expenses & Subconscious',
};

const SIGN_PERSONALITY: Record<string, { style: string; strength: string; blindSpot: string }> = {
  Aries: { style: 'bold, fast-moving, and direct', strength: 'taking initiative without waiting for permission', blindSpot: 'impatience when results take time' },
  Taurus: { style: 'steady, practical, and sensory-grounded', strength: 'patient endurance and building lasting value', blindSpot: 'stubbornly sticking to comfort zones' },
  Gemini: { style: 'curious, adaptable, and quick-minded', strength: 'connecting ideas, learning rapidly, and communicating', blindSpot: 'scattering energy across too many interests' },
  Cancer: { style: 'protective, intuitive, and emotionally perceptive', strength: 'reading people’s feelings and creating loyal bonds', blindSpot: 'taking slights personally or retreating inward' },
  Leo: { style: 'expressive, proud, and warm-hearted', strength: 'natural leadership, creativity, and loyalty', blindSpot: 'hesitating when recognition feels uncertain' },
  Virgo: { style: 'analytical, detail-oriented, and service-minded', strength: 'spotting flaws early and mastering practical craft', blindSpot: 'over-critiquing yourself or others' },
  Libra: { style: 'diplomatic, balanced, and aesthetically tuned', strength: 'weighing all sides and building fair partnerships', blindSpot: 'indecision when trying to keep everyone happy' },
  Scorpio: { style: 'intense, investigative, and fiercely private', strength: 'seeing beneath surface appearances and thriving in crisis', blindSpot: 'holding onto suspicion or unspoken tension' },
  Sagittarius: { style: 'visionary, truth-seeking, and freedom-loving', strength: 'big-picture optimism, philosophy, and learning', blindSpot: 'restlessness with rigid routine or small details' },
  Capricorn: { style: 'disciplined, strategic, and quietly ambitious', strength: 'playing the long game and earning real authority', blindSpot: 'being overly hard on yourself or overly guarded' },
  Aquarius: { style: 'independent, original, and future-focused', strength: 'unconventional thinking and staying objective', blindSpot: 'seeming emotionally detached when stressed' },
  Pisces: { style: 'empathetic, imaginative, and spiritually attuned', strength: 'deep intuition, compassion, and creative vision', blindSpot: 'absorbing others’ moods or avoiding harsh boundaries' },
};

const PLANET_ROLE: Record<string, string> = {
  Sun: 'your core identity, ego, and life direction',
  Moon: 'your emotional instincts, inner comfort, and day-to-day mind',
  Mercury: 'how you think, speak, analyze, and solve problems',
  Venus: 'what you love, how you attract relationships, and financial taste',
  Mars: 'how you take action, handle conflict, and chase goals',
  Jupiter: 'where you grow, attract luck, and find wisdom or mentors',
  Saturn: 'where life tests your patience before rewarding mastery',
  Uranus: 'where you crave freedom and unexpected breakthroughs',
  Neptune: 'your imagination, ideals, and blind spots',
  Pluto: 'deep willpower, intensity, and major reinvention',
  'Rahu / North Node': 'your hunger for unconventional growth and new territory',
  'Ketu / South Node': 'natural past-instincts and areas where you seek inner detachment',
};

export interface ChartDeduction {
  headline: string;
  bigThree: Array<{
    title: string;
    placement: string;
    plainMeaning: string;
  }>;
  dominantAreas: string[];
  superpowers: string[];
  watchOuts: string[];
  currentScenario: {
    summary: string;
    careerAndMoney: string;
    relationshipsAndMind: string;
    nextStep: string;
  };
}

export function deducePlanetMeaning(
  planet: PlanetPosition,
  tradition: AstrologyTradition,
): string {
  const sign = tradition === 'western' ? planet.tropicalSign : planet.siderealSign;
  const house = tradition === 'western' ? planet.houseWestern : planet.houseVedic;
  const role = PLANET_ROLE[planet.planet] ?? 'a key planetary influence';
  const signTrait = SIGN_PERSONALITY[sign];
  const houseArea = HOUSE_PLAIN_NAMES[house] ?? `House ${house}`;

  const modifiers: string[] = [];
  if (planet.dignity === 'Exalted' || planet.dignity === 'Own Sign') {
    modifiers.push(`especially strong (${planet.dignity})`);
  } else if (planet.dignity === 'Debilitated') {
    modifiers.push('requires conscious effort to balance (Debilitated)');
  }
  if (planet.retrograde && !planet.planet.includes('Node')) {
    modifiers.push('works more inwardly before showing outwardly (Retrograde)');
  }
  if (planet.combust) {
    modifiers.push('blended closely with your ego/Sun (Combust)');
  }

  return `${planet.planet} governs ${role}. In ${sign}, it expresses in a ${signTrait?.style ?? 'distinctive'} way, directing its energy toward ${houseArea.toLowerCase()} (House ${house})${modifiers.length > 0 ? ` — ${modifiers.join('; ')}` : ''}.`;
}

export function deduceChartScenario(
  chart: NatalChart,
  tradition: AstrologyTradition,
): ChartDeduction {
  const sun = chart.planets.find((p) => p.planet === 'Sun')!;
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const isW = tradition === 'western';

  const sunSign = isW ? sun.tropicalSign : sun.siderealSign;
  const moonSign = isW ? moon.tropicalSign : moon.siderealSign;
  const ascSign = isW ? chart.ascendantSignWestern : chart.ascendantSignVedic;

  const sunH = isW ? sun.houseWestern : sun.houseVedic;
  const moonH = isW ? moon.houseWestern : moon.houseVedic;

  const sunTrait = SIGN_PERSONALITY[sunSign];
  const moonTrait = SIGN_PERSONALITY[moonSign];
  const ascTrait = SIGN_PERSONALITY[ascSign];

  const article = /^[aeiou]/i.test(ascTrait.style) ? 'an' : 'a';
  const headline = `At heart you are ${sunTrait.style}, driven emotionally by a ${moonTrait.style} inner world, while showing ${article} ${ascTrait.style} approach to life.`;

  const bigThree = [
    {
      title: 'Core Purpose (Sun)',
      placement: `${sunSign} · House ${sunH}`,
      plainMeaning: `Your life energy centers on ${HOUSE_PLAIN_NAMES[sunH].toLowerCase()}. You thrive through ${sunTrait.strength}, though watch out for ${sunTrait.blindSpot}.`,
    },
    {
      title: 'Inner Mind & Emotions (Moon)',
      placement: isW
        ? `${moonSign} · House ${moonH}`
        : `${moonSign} (${moon.nakshatra} P${moon.nakshatraPada}) · House ${moonH}`,
      plainMeaning: `Internally, you process life through a ${moonTrait.style} lens. Emotional peace comes when you lean into ${moonTrait.strength} around ${HOUSE_PLAIN_NAMES[moonH].toLowerCase()}.`,
    },
    {
      title: 'Outer Style & Path (Rising)',
      placement: `${ascSign} · House 1`,
      plainMeaning: `People first experience you as ${ascTrait.style}. Your biggest natural advantage is ${ascTrait.strength}, while your growth edge is ${ascTrait.blindSpot}.`,
    },
  ];

  // House clustering deduction
  const houseCounts = new Map<number, string[]>();
  for (const p of chart.planets.slice(0, 9)) {
    const h = isW ? p.houseWestern : p.houseVedic;
    houseCounts.set(h, [...(houseCounts.get(h) ?? []), p.planet]);
  }
  const topHouses = Array.from(houseCounts.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3);

  const dominantAreas = topHouses.map(
    ([h, list]) =>
      `House ${h} (${HOUSE_PLAIN_NAMES[h]}): ${list.length} placement(s) (${list.join(', ')}) make this a major life focus.`,
  );

  // Superpowers & Watch-outs
  const superpowers: string[] = [];
  const watchOuts: string[] = [];

  for (const p of chart.planets.slice(0, 7)) {
    const h = isW ? p.houseWestern : p.houseVedic;
    if (p.dignity === 'Exalted' || p.dignity === 'Own Sign') {
      superpowers.push(
        `${p.planet} is ${p.dignity} in ${p.siderealSign}: strong natural capability in ${HOUSE_PLAIN_NAMES[h].toLowerCase()}.`,
      );
    }
    if (p.dignity === 'Debilitated') {
      watchOuts.push(
        `${p.planet} in ${p.siderealSign} (House ${h}) asks for patience and conscious skill-building rather than rushing.`,
      );
    }
    if (p.retrograde && !p.planet.includes('Node')) {
      watchOuts.push(
        `Retrograde ${p.planet} in House ${h}: you think deeply before committing in ${HOUSE_PLAIN_NAMES[h].toLowerCase()}; don't let self-doubt stall action.`,
      );
    }
  }

  const yogas = detectVedicYogas(chart);
  for (const y of yogas.slice(0, 2)) {
    superpowers.push(`${y.name}: ${y.effect}`);
  }

  if (chart.aspects[0]) {
    const a = chart.aspects[0];
    const target = a.harmony === 'challenging' ? watchOuts : superpowers;
    target.push(
      `Tight ${a.planetA}–${a.planetB} ${a.aspectName} (${a.orb}°): creates a defining ${
        a.harmony === 'challenging'
          ? 'inner tug-of-war that builds strength once balanced'
          : 'natural synergy between these two parts of your personality'
      }.`,
    );
  }

  if (superpowers.length === 0) {
    superpowers.push(`Strong adaptability: your ${ascSign} Rising and ${sunSign} Sun balance vision with action.`);
  }
  if (watchOuts.length === 0) {
    watchOuts.push(`Watch ${sunTrait.blindSpot} and ${moonTrait.blindSpot} when under deadline pressure.`);
  }

  // Current Scenario Deduction (combining Dasha + Gochara + Profection + Upcoming Transits)
  const dasha = calculateVimshottariDasha(chart);
  const gochara = calculateGochara(chart);
  const vp = calculateVarshaphal(chart);
  const mdPlanet = dasha.currentMahadasha.lord;
  const adPlanet = dasha.currentAntardasha.lord;
  const pdPlanet = dasha.currentPratyantardasha.lord;

  const mdPos = chart.planets.find((p) => p.planet === mdPlanet);
  const adPos = chart.planets.find((p) => p.planet === adPlanet);
  const mdHouse = mdPos ? (isW ? mdPos.houseWestern : mdPos.houseVedic) : 1;
  const adHouse = adPos ? (isW ? adPos.houseWestern : adPos.houseVedic) : 1;

  const favCount = gochara.transits.filter((g) => g.favorable).length;
  const nextPeak = chart.upcomingTransits[0];

  const summary = isW
    ? `At age ${chart.annualProfection.age}, your yearly spotlight sits on House ${chart.annualProfection.house} (${HOUSE_PLAIN_NAMES[chart.annualProfection.house]}), making ${chart.annualProfection.timeLord} themes decisive this year. Meanwhile, your longer life chapter focuses on ${HOUSE_PLAIN_NAMES[mdHouse].toLowerCase()}.`
    : `You are currently in a ${mdPlanet}–${adPlanet}–${pdPlanet} chapter. In plain terms, your big multi-year focus centers on ${HOUSE_PLAIN_NAMES[mdHouse].toLowerCase()}, while your immediate day-to-day lessons revolve around ${HOUSE_PLAIN_NAMES[adHouse].toLowerCase()} (${adPlanet}).`;

  const careerAndMoney =
    favCount >= 4
      ? `Supportive planetary transits (${favCount} of 7 favorable) favor steady career progress, negotiations, and practical financial gains—especially if you focus on ${HOUSE_PLAIN_NAMES[adHouse].toLowerCase()}.`
      : `Current transits are mixed (${favCount} of 7 favorable), meaning progress comes from methodical work and patience rather than risky shortcuts. Focus on tightening skills and avoiding impulsive spending.`;

  const relationshipsAndMind = gochara.sadeSatiStatus.startsWith('Active')
    ? `Because Saturn's Sade Sati is active, you may feel extra emotional weight or slower results—stay grounded, prioritize sleep, and keep communication honest.`
    : `Sade Sati is not active right now, keeping emotional pressure lighter. With ${vp.varshaLagnaSign} rising in your ${vp.year} annual chart (Muntha in House ${vp.munthaHouse}), lean into ${HOUSE_PLAIN_NAMES[vp.munthaHouse].toLowerCase()}.`;

  const nextStep = nextPeak
    ? `Mark ${nextPeak.peakDate} on your calendar: ${nextPeak.transitPlanet} activates your natal ${nextPeak.natalPlanet} (House ${isW ? nextPeak.natalHouseWestern : nextPeak.natalHouseVedic}), bringing a clear turning point in ${HOUSE_PLAIN_NAMES[isW ? nextPeak.natalHouseWestern : nextPeak.natalHouseVedic].toLowerCase()}.`
    : `Keep consistent routines around ${HOUSE_PLAIN_NAMES[adHouse].toLowerCase()} and review your 30-day Monthly Forecast for exact timing windows.`;

  return {
    headline,
    bigThree,
    dominantAreas,
    superpowers: superpowers.slice(0, 4),
    watchOuts: watchOuts.slice(0, 4),
    currentScenario: {
      summary,
      careerAndMoney,
      relationshipsAndMind,
      nextStep,
    },
  };
}

export function deduceDivisionalStory(
  chart: NatalChart,
  divChart: DivisionalChart,
  extra?: { munthaHouse?: number; solarReturnLocalIso?: string },
): string {
  const ascTrait = SIGN_PERSONALITY[divChart.ascendantSignName];
  const sun = divChart.placements.find((p) => p.planet === 'Sun');
  const venus = divChart.placements.find((p) => p.planet === 'Venus');
  const saturn = divChart.placements.find((p) => p.planet === 'Saturn');

  if (divChart.division === 'D1') {
    const moon = chart.planets.find((p) => p.planet === 'Moon')!;
    return `Your main birth chart (D1) shows the overall blueprint of your life. With ${divChart.ascendantSignName} rising, you operate in a ${ascTrait.style} way, while your Moon in House ${moon.houseVedic} (${HOUSE_PLAIN_NAMES[moon.houseVedic].toLowerCase()}) drives your emotional priorities.`;
  }
  if (divChart.division === 'D9') {
    return `Navamsa (D9) reveals your deeper inner strength, spiritual alignment, and marriage/partnership dynamics. With ${divChart.ascendantSignName} rising in D9 and Venus in House ${venus?.house ?? 1} (${HOUSE_PLAIN_NAMES[venus?.house ?? 1].toLowerCase()}), lasting relationships flourish when built on ${ascTrait.strength}.`;
  }
  if (divChart.division === 'D10') {
    return `Dashamsa (D10) zooms in specifically on career, public achievement, and authority. With ${divChart.ascendantSignName} rising in D10, Sun in House ${sun?.house ?? 1}, and Saturn in House ${saturn?.house ?? 1}, professional recognition grows fastest through ${ascTrait.strength} and consistent execution in ${HOUSE_PLAIN_NAMES[sun?.house ?? 1].toLowerCase()}.`;
  }
  return `Your ${divChart.label} maps this year's solar cycle (starting ${extra?.solarReturnLocalIso ?? ''}). With ${divChart.ascendantSignName} rising for the year and Muntha sitting in House ${extra?.munthaHouse ?? 1}, your biggest growth and turning points this year revolve around ${HOUSE_PLAIN_NAMES[extra?.munthaHouse ?? 1].toLowerCase()}.`;
}

export function deduceAshtakavargaStory(
  chart: NatalChart,
  av: AshtakavargaTable,
): string {
  const ascIdx = Math.floor(chart.ascendantSidereal / 30) % 12;
  const houses = Array.from({ length: 12 }, (_, h) => {
    const sIdx = (ascIdx + h) % 12;
    return { house: h + 1, sign: av.signs[sIdx], points: av.sarvashtakavarga[sIdx] };
  }).sort((a, b) => b.points - a.points);

  const strongest = houses.slice(0, 2);
  const weakest = houses[houses.length - 1];

  return `Strongest life support: House ${strongest[0].house} (${HOUSE_PLAIN_NAMES[strongest[0].house]}, ${strongest[0].points} pts) and House ${strongest[1].house} (${HOUSE_PLAIN_NAMES[strongest[1].house]}, ${strongest[1].points} pts) naturally bring easier wins when planets transit through them. Lowest support: House ${weakest.house} (${HOUSE_PLAIN_NAMES[weakest.house]}, ${weakest.points} pts) rewards patience and careful planning over rushed risks.`;
}
