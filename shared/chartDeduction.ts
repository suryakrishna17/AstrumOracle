import type {
  AspectInfo,
  AshtakavargaTable,
  AstrologyTradition,
  DailyMuhurtaSummary,
  DashaPeriod,
  DivisionalChart,
  GocharaTransit,
  KundliMilanResult,
  NatalChart,
  PanchangInfo,
  PlanetPosition,
  ShadbalaItem,
  UpcomingTransitPeak,
} from './types.js';
import { calculateNumerologyProfile } from './numerologyEngine.js';
import {
  buildForecastContext,
  calculateAshtakavarga,
  calculateDailyMuhurta,
  calculateGochara,
  calculateShadbala,
  calculateVarshaphal,
  calculateVimshottariDasha,
  calculateYoginiDasha,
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
  if (divChart.division === 'D4') {
    const mars = divChart.placements.find((p) => p.planet === 'Mars');
    return `Chaturthamsha (D4) shows fixed assets, real estate, residence, and inner contentment. With ${divChart.ascendantSignName} rising in D4 and Mars in House ${mars?.house ?? 1}, property and long-term comfort grow steadily through ${ascTrait.strength}.`;
  }
  if (divChart.division === 'D7') {
    const jupiter = divChart.placements.find((p) => p.planet === 'Jupiter');
    return `Saptamsha (D7) reflects creative legacy, romance, and children. With ${divChart.ascendantSignName} rising and Jupiter in House ${jupiter?.house ?? 1} (${HOUSE_PLAIN_NAMES[jupiter?.house ?? 1].toLowerCase()}), creative joy and family lineage flourish via ${ascTrait.strength}.`;
  }
  if (divChart.division === 'D9') {
    return `Navamsa (D9) reveals your deeper inner strength, spiritual alignment, and marriage/partnership dynamics. With ${divChart.ascendantSignName} rising in D9 and Venus in House ${venus?.house ?? 1} (${HOUSE_PLAIN_NAMES[venus?.house ?? 1].toLowerCase()}), lasting relationships flourish when built on ${ascTrait.strength}.`;
  }
  if (divChart.division === 'D10') {
    return `Dashamsa (D10) zooms in specifically on career, public achievement, and authority. With ${divChart.ascendantSignName} rising in D10, Sun in House ${sun?.house ?? 1}, and Saturn in House ${saturn?.house ?? 1}, professional recognition grows fastest through ${ascTrait.strength} and consistent execution in ${HOUSE_PLAIN_NAMES[sun?.house ?? 1].toLowerCase()}.`;
  }
  if (divChart.division === 'D12') {
    return `Dwadashamsha (D12) illuminates parental blessings, family roots, and inherited strengths. With ${divChart.ascendantSignName} rising in D12, ancestral resilience shows through ${ascTrait.strength}.`;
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

// --- Plain-English Predictions & Explanations for Non-Astrologers ---

const DASHA_PLANET_DOMAIN: Record<string, { focus: string; wins: string; test: string }> = {
  Sun: {
    focus: 'leadership, career visibility, personal confidence, and authority figures',
    wins: 'stepping into visible roles, recognition from seniors, and clarifying your long-term ambition',
    test: 'ego clashes or overworking without resting',
  },
  Moon: {
    focus: 'emotional wellbeing, home/family matters, public rapport, and mental peace',
    wins: 'deeper intuition, supportive family ties, creative sensitivity, and lifestyle comfort',
    test: 'mood swings, overthinking, or absorbing stress from others',
  },
  Mars: {
    focus: 'bold initiative, physical drive, competition, property, and decisive execution',
    wins: 'fast progress on stalled goals, courage under pressure, and technical/athletic momentum',
    test: 'impatience, sharp speech, or burnout from rushing',
  },
  Mercury: {
    focus: 'communication, learning, commerce, contracts, analytics, and writing',
    wins: 'skill mastery, smart deals, exams/interviews, networking, and sharp problem-solving',
    test: 'nervous restlessness or spreading attention too thin',
  },
  Jupiter: {
    focus: 'growth, mentors, higher education, finances, wisdom, and fortunate expansion',
    wins: 'wise guidance, expanding opportunities, steady prosperity, and long-horizon luck',
    test: 'overcommitting or assuming luck replaces preparation',
  },
  Venus: {
    focus: 'relationships, marriage/romance, design, comfort, luxury, and creative income',
    wins: 'warmer partnerships, aesthetic taste, financial ease, and harmonious social life',
    test: 'overspending on comfort or avoiding difficult conversations',
  },
  Saturn: {
    focus: 'discipline, career restructuring, endurance, long-term foundations, and real responsibility',
    wins: 'lasting respect, mastery through steady effort, and durable financial/career stability',
    test: 'delays that test patience or heavy self-criticism when results come slowly',
  },
  Rahu: {
    focus: 'unconventional breakthroughs, ambition, technology, foreign links, and rapid pivots',
    wins: 'breaking old limits, bold reinvention, and sudden rises in unfamiliar arenas',
    test: 'chasing illusions, anxiety, or taking shortcuts before verifying facts',
  },
  Ketu: {
    focus: 'inner clarity, research, spiritual insight, specialization, and letting go of dead weight',
    wins: 'deep mastery behind the scenes, detaching from draining obligations, and sharp intuition',
    test: 'feeling temporarily disconnected or losing interest in routine rewards',
  },
};

const HOUSE_OUTCOME_SHORT: Record<number, string> = {
  1: 'your personal identity, health, and self-direction',
  2: 'income, family stability, and how you speak',
  3: 'courage, communication skills, and self-made effort',
  4: 'home life, property, mother/family peace, and emotional grounding',
  5: 'creative projects, study, children/romance, and smart judgment',
  6: 'daily work routine, overcoming rivals, and health discipline',
  7: 'marriage, committed partnerships, clients, and public dealings',
  8: 'deep research, shared money, sudden changes, and inner resilience',
  9: 'higher learning, travel, mentors, and long-term fortune',
  10: 'career status, leadership, reputation, and major achievements',
  11: 'earnings growth, influential networks, and fulfilling big goals',
  12: 'foreign connections, quiet focus, spiritual rest, and managing expenses',
};

export interface DashaPredictionDeduction {
  whatIsDasha: string;
  headline: string;
  likelyEvents: string[];
  watchOut: string;
  bestMove: string;
}

export function deduceDashaPrediction(
  chart: NatalChart,
  maha: DashaPeriod,
  antar: DashaPeriod,
  pratyantar?: DashaPeriod | null,
): DashaPredictionDeduction {
  const findPlanet = (lord: string) =>
    chart.planets.find((p) => p.planet === lord || p.planet.startsWith(lord));

  const mdPlanet = findPlanet(maha.lord);
  const adPlanet = findPlanet(antar.lord);
  const pdPlanet = pratyantar ? findPlanet(pratyantar.lord) : undefined;

  const mdHouse = mdPlanet?.houseVedic ?? 1;
  const adHouse = adPlanet?.houseVedic ?? 1;
  const pdHouse = pdPlanet?.houseVedic ?? adHouse;

  const mdDomain = DASHA_PLANET_DOMAIN[maha.lord] ?? DASHA_PLANET_DOMAIN.Sun;
  const adDomain = DASHA_PLANET_DOMAIN[antar.lord] ?? DASHA_PLANET_DOMAIN.Moon;
  const pdDomain = pratyantar
    ? (DASHA_PLANET_DOMAIN[pratyantar.lord] ?? adDomain)
    : undefined;

  const dignityNote =
    adPlanet && (adPlanet.dignity === 'Exalted' || adPlanet.dignity === 'Own Sign')
      ? `Because ${antar.lord} is ${adPlanet.dignity} in your birth chart, its results tend to arrive cleanly and strongly.`
      : adPlanet?.dignity === 'Debilitated'
        ? `Because ${antar.lord} is Debilitated in your chart, progress here rewards patient preparation rather than shortcuts.`
        : adPlanet?.retrograde && !antar.lord.includes('Rahu') && !antar.lord.includes('Ketu')
          ? `Because ${antar.lord} is Retrograde natally, breakthroughs often come after revising or revisiting an earlier plan.`
          : '';

  const headline = `${maha.lord} sets your big ${maha.years}-year life backdrop around ${HOUSE_OUTCOME_SHORT[mdHouse]}, while ${antar.lord} (${antar.startDate} → ${antar.endDate}) activates ${HOUSE_OUTCOME_SHORT[adHouse]}.`;

  const likelyEvents = [
    `Main Chapter (${maha.lord} MD): Life pushes you to grow in ${mdDomain.focus}. Expect ongoing developments around House ${mdHouse} (${HOUSE_PLAIN_NAMES[mdHouse].toLowerCase()}).`,
    `Active Sub-Period (${antar.lord} AD): Concrete events center on ${adDomain.wins}, especially tied to ${HOUSE_OUTCOME_SHORT[adHouse]}. ${dignityNote}`.trim(),
    pratyantar && pdDomain
      ? `Short-Term Trigger (${pratyantar.lord} PD · ${pratyantar.startDate} → ${pratyantar.endDate}): Day-to-day mood and quick decisions highlight ${pdDomain.focus} around House ${pdHouse} (${HOUSE_OUTCOME_SHORT[pdHouse]}).`
      : `Timeline Rhythm: Notice key announcements, conversations, or turning points near the start and midpoint of ${antar.startDate.slice(0, 7)} → ${antar.endDate.slice(0, 7)}.`,
  ];

  const watchOut = `${maha.lord}–${antar.lord} friction can show up as ${adDomain.test} (alongside ${mdDomain.test}).`;
  const bestMove = `Lean into ${adDomain.wins} while staying disciplined in ${HOUSE_OUTCOME_SHORT[mdHouse]}.`;

  return {
    whatIsDasha:
      'Vimshottari Dasha is your cosmic life calendar: Mahadasha is the multi-year chapter, Antardasha is the active sub-plot for these months, and Pratyantardasha pinpoints week-to-week triggers.',
    headline,
    likelyEvents,
    watchOut,
    bestMove,
  };
}

export function deducePanchangAndMuhurtaMeaning(
  panchang: PanchangInfo,
  muhurta: DailyMuhurtaSummary,
): {
  summary: string;
  bestWindowTip: string;
  avoidTip: string;
} {
  const pakshaMeaning =
    panchang.paksha === 'Shukla'
      ? 'Waxing Moon (building energy — favors starting, growing, and pitching)'
      : 'Waning Moon (refining energy — favors finishing, reviewing, decluttering, and healing)';

  const vishtiNote = panchang.karana.includes('Vishti')
    ? ' Note: Vishti/Bhadra Karana favors routine/research work over signing brand-new deals.'
    : '';

  return {
    summary: `Today is ruled by ${panchang.varaLord} (${panchang.vara}) during ${pakshaMeaning}. The Moon in ${panchang.nakshatra} (${panchang.tithiName} Tithi, ${panchang.yoga} Yoga) sets a ${muhurta.moonIlluminationPct}% illuminated ${muhurta.moonPhaseName.toLowerCase()} tone.${vishtiNote}`,
    bestWindowTip: `Best window for important calls, decisions, or starts: ${muhurta.abhijitMuhurta.startTime}–${muhurta.abhijitMuhurta.endTime} (Abhijit Muhurta), or any Amrit / Shubh / Labh Choghadiya slot.`,
    avoidTip: `Pause high-stakes purchases or major launches during Rahu Kaal (${muhurta.rahuKaal.startTime}–${muhurta.rahuKaal.endTime}); use it for normal routine tasks.`,
  };
}

export function deduceGocharaRowMeaning(g: GocharaTransit): string {
  const bindus = g.bindus ?? 4;
  const domain = DASHA_PLANET_DOMAIN[g.planet]?.focus ?? 'everyday momentum';
  const houseShort = HOUSE_OUTCOME_SHORT[g.houseFromMoon] ?? `House ${g.houseFromMoon}`;
  if (g.favorable && bindus >= 4) {
    return `Supportive transit (${bindus}/8 strength) activating ${houseShort}: smooth progress in ${domain}.`;
  }
  if (bindus >= 5) {
    return `Protected by strong personal bindus (${bindus}/8): steady results around ${houseShort} despite minor delays.`;
  }
  return `Tests patience (${bindus}/8 strength) around ${houseShort}: slow down and double-check details in ${domain}.`;
}

export function deduceShadbalaMeaning(shadbala: ShadbalaItem[]): string {
  const sorted = [...shadbala].sort((a, b) => b.percentage - a.percentage);
  const strongest = sorted.slice(0, 2);
  const weakest = sorted[sorted.length - 1];
  return `Your strongest planetary engines are ${strongest[0].planet} (${strongest[0].percentage}%) and ${strongest[1].planet} (${strongest[1].percentage}%) — efforts tied to them convert naturally into results. ${weakest.planet} (${weakest.percentage}%) is lower in raw strength, meaning consistency and patience matter most for ${DASHA_PLANET_DOMAIN[weakest.planet]?.focus ?? 'its themes'}.`;
}

export function deduceMilanMeaning(
  milan: KundliMilanResult,
  nameA: string,
  nameB: string,
): string {
  const strong = milan.kootas.filter((k) => k.points >= k.maxPoints * 0.7).map((k) => k.name);
  const low = milan.kootas.filter((k) => k.points === 0).map((k) => `${k.name} (${k.note.toLowerCase()})`);
  const cancelledNotes = [
    milan.mangalDoshaA.cancelled ? `${nameA}: ${milan.mangalDoshaA.reason}` : '',
    milan.mangalDoshaB.cancelled ? `${nameB}: ${milan.mangalDoshaB.reason}` : '',
  ]
    .filter(Boolean)
    .join('; ');
  const doshaNote =
    milan.mangalDoshaA.hasDosha === milan.mangalDoshaB.hasDosha
      ? cancelledNotes
        ? `Mars temperament is balanced (${cancelledNotes}).`
        : 'Mars temperament is balanced between both charts.'
      : `One chart carries active Mangal Dosha (${milan.mangalDoshaA.hasDosha ? nameA : nameB}), which mainly highlights differences in conflict style or directness — honest communication bridges this easily.`;

  return `At ${milan.totalPoints}/36 Gunas (${milan.verdict}), ${nameA} and ${nameB} naturally align strongest on ${strong.length > 0 ? strong.join(', ') : 'shared adaptability'}. ${
    low.length > 0 ? `Areas needing conscious care: ${low.join('; ')}. ` : 'No major 0-point Koota friction appears. '
  }${doshaNote}`;
}

export function deduceAspectMeaning(a: AspectInfo): string {
  const nature =
    a.aspectName === 'Conjunction'
      ? 'blends closely so the two urges act together'
      : a.aspectName === 'Trine' || a.aspectName === 'Sextile'
        ? 'flows easily and gives natural talent between them'
        : 'creates productive tension that pushes you to master both';
  const roleA = PLANET_ROLE[a.planetA] ?? a.planetA;
  const roleB = PLANET_ROLE[a.planetB] ?? a.planetB;
  return `Your ${a.planetA} (${roleA.replace(/^your /, '')}) and ${a.planetB} (${roleB.replace(/^your /, '')}) ${nature} (${a.orb}° orb).`;
}

export function deduceUpcomingPeakPrediction(
  peak: UpcomingTransitPeak,
  tradition: AstrologyTradition,
): string {
  const house = tradition === 'western' ? peak.natalHouseWestern : peak.natalHouseVedic;
  const tDomain = DASHA_PLANET_DOMAIN[peak.transitPlanet]?.focus ?? peak.transitPlanet;
  const houseArea = HOUSE_OUTCOME_SHORT[house] ?? `House ${house}`;
  const tone =
    peak.aspectName === 'Trine' || peak.aspectName === 'Sextile'
      ? 'opens a smooth door or helpful conversation'
      : peak.aspectName === 'Conjunction'
        ? 'brings a clear spotlight or fresh start'
        : 'triggers a decision or pressure test to resolve something directly';
  return `Around ${peak.peakDate}, sky ${peak.transitPlanet} (${tDomain}) meets your natal ${peak.natalPlanet} — this ${tone} in ${houseArea}.`;
}

export interface CosmicPulseArea {
  id: 'career' | 'love' | 'money' | 'focus';
  label: string;
  score: number;
  status: 'Peak' | 'Supportive' | 'Steady' | 'Mindful';
  insight: string;
}

export interface CosmicPulseSummary {
  overallScore: number;
  headline: string;
  peakWindow: string;
  cautionWindow: string;
  taraLabel: string;
  cosmicSignature: string;
  areas: CosmicPulseArea[];
}

function clampPulse(v: number): number {
  return Math.max(38, Math.min(98, Math.round(v)));
}

function pulseStatus(score: number): CosmicPulseArea['status'] {
  if (score >= 82) return 'Peak';
  if (score >= 70) return 'Supportive';
  if (score >= 56) return 'Steady';
  return 'Mindful';
}

export function computeCosmicPulse(
  chart: NatalChart,
  tradition: AstrologyTradition,
  nowDate: Date = new Date(),
): CosmicPulseSummary {
  const dasha = calculateVimshottariDasha(chart, nowDate);
  const yogini = calculateYoginiDasha(chart, nowDate);
  const shadbala = calculateShadbala(chart);
  const av = calculateAshtakavarga(chart);
  const gochara = calculateGochara(chart, nowDate);
  const muhurta = calculateDailyMuhurta(
    nowDate,
    chart.input.latitude,
    chart.input.longitude,
    chart.input.timezoneOffsetHours,
  );
  const fc = buildForecastContext(chart, 'daily', nowDate);
  const num = calculateNumerologyProfile(chart.input, nowDate);

  const ascIdx = Math.floor(chart.ascendantSidereal / 30) % 12;
  const houseBindus = (h: number) => av.sarvashtakavarga[(ascIdx + (h - 1)) % 12] ?? 28;
  const shadbalaPct = (planet: string) =>
    shadbala.find((s) => s.planet === planet)?.percentage ?? 95;
  const isGocharaFav = (planet: string) =>
    Boolean(gochara.transits.find((g) => g.planet === planet)?.favorable);

  const mdLord = dasha.currentMahadasha.lord;
  const adLord = dasha.currentAntardasha.lord;
  const pdLord = dasha.currentPratyantardasha.lord;
  const taraBonus =
    fc.taraBala.quality === 'Auspicious' ? 8 : fc.taraBala.quality === 'Mixed' ? 2 : -6;
  const sadePenalty = gochara.sadeSatiStatus.startsWith('Active') ? -6 : 3;

  const careerScore = clampPulse(
    52 +
      (houseBindus(10) - 25) * 1.4 +
      (shadbalaPct('Saturn') + shadbalaPct('Sun') - 190) * 0.12 +
      (['Sun', 'Saturn', 'Jupiter', 'Mercury'].includes(adLord) ? 7 : 2) +
      (isGocharaFav('Sun') || isGocharaFav('Jupiter') ? 6 : 0) +
      (num.personalYear === 1 || num.personalYear === 8 ? 5 : 2),
  );

  const loveScore = clampPulse(
    54 +
      ((houseBindus(5) + houseBindus(7)) / 2 - 25) * 1.2 +
      (shadbalaPct('Venus') + shadbalaPct('Moon') - 185) * 0.12 +
      (['Venus', 'Moon', 'Jupiter'].includes(pdLord) || adLord === 'Venus' ? 9 : 2) +
      (isGocharaFav('Venus') ? 6 : 0) +
      sadePenalty,
  );

  const moneyScore = clampPulse(
    50 +
      ((houseBindus(2) + houseBindus(11)) / 2 - 25) * 1.3 +
      (shadbalaPct('Jupiter') + shadbalaPct('Mercury') - 175) * 0.12 +
      (isGocharaFav('Jupiter') || isGocharaFav('Venus') ? 6 : 0) +
      (num.personalYear === 3 || num.personalYear === 6 || num.personalYear === 8 ? 5 : 1),
  );

  const focusScore = clampPulse(
    54 +
      (shadbalaPct('Mercury') + shadbalaPct('Jupiter') - 175) * 0.14 +
      taraBonus +
      (['Mercury', 'Jupiter', 'Ketu'].includes(adLord) ? 7 : 2) +
      (num.personalDay === 3 || num.personalDay === 5 || num.personalDay === 7 ? 5 : 2),
  );

  const areas: CosmicPulseArea[] = [
    {
      id: 'career',
      label: 'Career & Drive',
      score: careerScore,
      status: pulseStatus(careerScore),
      insight:
        careerScore >= 75
          ? 'Strong executive traction—ideal for pitching work, interviews, or visible milestones.'
          : 'Methodical consistency beats rushed moves today; focus on core craft and deliverables.',
    },
    {
      id: 'love',
      label: 'Love & Harmony',
      score: loveScore,
      status: pulseStatus(loveScore),
      insight:
        loveScore >= 75
          ? 'Warm relational openness—good window for candid affection, dates, or honest talks.'
          : 'Lead with patience and listen closely before reacting to small misunderstandings.',
    },
    {
      id: 'money',
      label: 'Money & Gains',
      score: moneyScore,
      status: pulseStatus(moneyScore),
      insight:
        moneyScore >= 75
          ? `Supportive ${houseBindus(11)}-pt H11 gains alignment—favorable for deals and referrals.`
          : 'Keep spending intentional and review details cleanly before signing financial commitments.',
    },
    {
      id: 'focus',
      label: 'Focus & Study',
      score: focusScore,
      status: pulseStatus(focusScore),
      insight:
        focusScore >= 75
          ? `Sharp mental bandwidth (${fc.taraBala.name.split(' ')[0]} Tara)—great for deep study and strategy.`
          : 'Work in calm focused blocks and verify important messages or test details twice.',
    },
  ];

  const overallScore = Math.round(
    (careerScore + loveScore + moneyScore + focusScore) / 4,
  );
  const strongest = [...areas].sort((a, b) => b.score - a.score)[0];

  return {
    overallScore,
    headline: `Today peaks in ${strongest.label} (${strongest.score}%) under ${mdLord}/${adLord} Dasha × Personal Year ${num.personalYear} (${tradition === 'western' ? 'Tropical' : 'Vedic'} synthesis).`,
    peakWindow: `${muhurta.abhijitMuhurta.startTime}–${muhurta.abhijitMuhurta.endTime}`,
    cautionWindow: `${muhurta.rahuKaal.startTime}–${muhurta.rahuKaal.endTime}`,
    taraLabel: fc.taraBala.name.split(' ')[0],
    cosmicSignature: `${mdLord}/${adLord}/${pdLord} · ${yogini.currentYogini.yogini} Yogini · PY ${num.personalYear}/PD ${num.personalDay}`,
    areas,
  };
}
