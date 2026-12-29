import type {
  AstrologyTradition,
  DrawnTarotCard,
  NatalChart,
  OracleReadingRequest,
} from './types.js';
import { formatDegree } from './astrologyEngine.js';
import { calculateNumerologyProfile } from './numerologyEngine.js';
import {
  buildForecastContext,
  calculateDivisionalChart,
  calculateGochara,
  calculateVimshottariDasha,
  detectVedicYogas,
} from './vedicEngine.js';

const HOUSE_EVENT_DOMAINS: Record<
  number,
  { area: string; events: string; caution: string }
> = {
  1: {
    area: 'Self, Vitality & Personal Direction',
    events: 'spotlight on your personal goals, physical energy shifts, and taking the lead on a fresh initiative',
    caution: 'avoid reacting impulsively out of impatience',
  },
  2: {
    area: 'Finances, Income & Speech',
    events: 'money discussions, budgeting or spending decisions, and candid conversations with family',
    caution: 'watch sharp words or impulse purchases',
  },
  3: {
    area: 'Communication, Short Trips & Execution',
    events: 'busy messages, calls, meetings, short travel, paperwork, or fast progress on a skill or pitch',
    caution: 'double-check schedules and texts before sending',
  },
  4: {
    area: 'Home, Family & Inner Peace',
    events: 'domestic responsibilities, family check-ins, home/living-space adjustments, and craving quiet comfort',
    caution: 'don’t let nostalgia or household stress derail your focus',
  },
  5: {
    area: 'Creativity, Romance & Learning',
    events: 'creative breakthroughs, romantic sparks, social fun, exam/study wins, or expressive passion projects',
    caution: 'avoid taking uncalculated speculative risks',
  },
  6: {
    area: 'Work Routine, Deadlines & Health',
    events: 'clearing backlogs, solving nagging practical problems, heavy task lists, and tuning daily health habits',
    caution: 'guard against burnout and petty workplace friction',
  },
  7: {
    area: 'Partnerships, Deals & Allies',
    events: 'important one-on-one talks, relationship turning points, client agreements, or meeting a key collaborator',
    caution: 'seek fair compromise rather than keeping score',
  },
  8: {
    area: 'Shared Resources & Deep Shifts',
    events: 'joint finances, taxes/reimbursements, confidential talks, or a sudden realization that shifts your strategy',
    caution: 'keep private plans discreet until terms are clear',
  },
  9: {
    area: 'Vision, Mentors & Travel',
    events: 'big-picture planning, guidance from an experienced mentor, academic/legal progress, or travel planning',
    caution: 'back big ideas with concrete ground steps',
  },
  10: {
    area: 'Career, Authority & Reputation',
    events: 'visible career milestones, interactions with bosses or decision-makers, and stepping into public responsibility',
    caution: 'don’t neglect personal rest while chasing results',
  },
  11: {
    area: 'Networks, Gains & Long-Term Goals',
    events: 'supportive friends, group collaborations, unexpected gains or recognition, and momentum on a major aspiration',
    caution: 'filter out noisy opinions that dilute your real goal',
  },
  12: {
    area: 'Rest, Closure & Behind-the-Scenes Prep',
    events: 'quiet solo work, wrapping up loose ends, vivid dreams/intuition, or unexpected minor expenses',
    caution: 'protect your sleep and step back from draining commitments',
  },
};

const PLANET_EVENT_THEMES: Record<string, string> = {
  Sun: 'visibility, confidence, leadership, and interactions with authority figures',
  Moon: 'emotional shifts, domestic focus, public mood, and intuitive hunches',
  Mercury: 'messages, negotiations, contracts, study, and rapid problem-solving',
  Venus: 'warmth, attraction, financial ease, diplomacy, and creative enjoyment',
  Mars: 'decisive action, physical drive, competition, and tackling tough obstacles head-on',
  Jupiter: 'luck, expansion, generous mentors, learning wins, and long-term growth',
  Saturn: 'serious commitments, patience-testing delays, discipline, and lasting structural rewards',
  Uranus: 'sudden schedule changes, unexpected news, and liberating breakthroughs',
  Neptune: 'creative inspiration, heightened sensitivity, or blurred details needing verification',
  Pluto: 'intense focus, power dynamics, hidden truths surfacing, and irreversible transformation',
  'Rahu / North Node': 'strong ambition, unfamiliar opportunities, and bold leaps outside your comfort zone',
  'Ketu / South Node': 'detachment, spiritual clarity, closure, and releasing what no longer fits',
};

function describeTransitEvent(
  transitPlanet: string,
  natalPlanet: string,
  aspectName: string,
  natalHouse: number,
): string {
  const houseInfo = HOUSE_EVENT_DOMAINS[natalHouse] ?? HOUSE_EVENT_DOMAINS[1];
  const tTheme = PLANET_EVENT_THEMES[transitPlanet] ?? 'shifting momentum';
  const nTheme = PLANET_EVENT_THEMES[natalPlanet] ?? 'core habits';

  if (aspectName === 'Trine' || aspectName === 'Sextile') {
    return `Smooth openings around **${houseInfo.area.toLowerCase()}**: ${tTheme} flows easily with your ${nTheme}, helping you make progress on ${houseInfo.events}.`;
  }
  if (aspectName === 'Square' || aspectName === 'Opposition') {
    return `A pressure test in **${houseInfo.area.toLowerCase()}**: ${tTheme} clashes with your ${nTheme}, likely bringing friction or a forcing decision around ${houseInfo.events} (${houseInfo.caution}).`;
  }
  return `Direct spotlight on **${houseInfo.area.toLowerCase()}**: ${tTheme} merges with your ${nTheme}, making ${houseInfo.events} a central theme.`;
}

/**
 * Finds genuine astrological links between drawn Tarot cards and a user's Natal Chart.
 */
export function findAstroTarotResonances(
  chart: NatalChart,
  cards: DrawnTarotCard[],
  tradition: AstrologyTradition,
): string[] {
  const resonances: string[] = [];
  const ascSign =
    tradition === 'western' ? chart.ascendantSignWestern : chart.ascendantSignVedic;

  for (const drawn of cards) {
    const astroText = drawn.card.astrology.toLowerCase();
    const matchedPlanets = chart.planets.filter((p) => {
      const sign = (tradition === 'western' ? p.tropicalSign : p.siderealSign).toLowerCase();
      const planetShort = p.planet.split(' ')[0].toLowerCase();
      return astroText.includes(sign) || astroText.includes(planetShort);
    });

    if (astroText.includes(ascSign.toLowerCase())) {
      resonances.push(
        `${drawn.card.name} (${drawn.positionName}) mirrors your ${ascSign} Ascendant (${drawn.card.astrology}).`,
      );
    }

    for (const mp of matchedPlanets.slice(0, 2)) {
      const sign = tradition === 'western' ? mp.tropicalSign : mp.siderealSign;
      const house = tradition === 'western' ? mp.houseWestern : mp.houseVedic;
      resonances.push(
        `${drawn.card.name} activates your natal ${mp.planet} in ${sign} (House ${house}) via ${drawn.card.astrology}.`,
      );
    }
  }

  return Array.from(new Set(resonances)).slice(0, 6);
}

/**
 * Deterministic, chart-aware fallback oracle used when no external AI key is configured.
 */
export function generateLocalOracleReading(req: OracleReadingRequest): {
  content: string;
  resonances: string[];
} {
  const { mode, tradition, chart, cards = [], question } = req;
  const resonances = chart && cards.length > 0 ? findAstroTarotResonances(chart, cards, tradition) : [];
  const lines: string[] = [];

  if (mode === 'natal' && chart) {
    const sun = chart.planets.find((p) => p.planet === 'Sun')!;
    const moon = chart.planets.find((p) => p.planet === 'Moon')!;
    const ascSign =
      tradition === 'western' ? chart.ascendantSignWestern : `${chart.ascendantSignVedic} (${chart.ascendantVedicName})`;
    const sunSign = tradition === 'western' ? sun.tropicalSign : `${sun.siderealSign} (${sun.vedicSignName})`;
    const moonSign = tradition === 'western' ? moon.tropicalSign : `${moon.siderealSign} (${moon.vedicSignName})`;

    lines.push(`### Celestial Blueprint for ${chart.input.name} (${tradition === 'western' ? 'Western Tropical' : 'Vedic Sidereal / Lahiri'})`);
    lines.push('');
    lines.push(
      `**Core Triad**: Sun in **${sunSign}** (${formatDegree(tradition === 'western' ? sun.tropicalDegree : sun.siderealDegree)}, House ${tradition === 'western' ? sun.houseWestern : sun.houseVedic}), Moon in **${moonSign}** (${tradition === 'vedic' ? `${moon.nakshatra} Pada ${moon.nakshatraPada}` : formatDegree(moon.tropicalDegree)}, House ${tradition === 'western' ? moon.houseWestern : moon.houseVedic}), and **${ascSign}** Ascendant.`,
    );
    lines.push('');
    lines.push('#### Elemental & Aspect Dynamics');
    lines.push(
      `Your chart carries **${chart.elementBalance.Fire} Fire**, **${chart.elementBalance.Earth} Earth**, **${chart.elementBalance.Air} Air**, and **${chart.elementBalance.Water} Water** placements. ` +
        (chart.aspects[0]
          ? `Your tightest natal aspect is **${chart.aspects[0].planetA} ${chart.aspects[0].aspectName} ${chart.aspects[0].planetB}** (${chart.aspects[0].orb}° orb), creating a defining ${chart.aspects[0].harmony} signature.`
          : ''),
    );
    if (tradition === 'vedic') {
      const dasha = calculateVimshottariDasha(chart);
      const d9 = calculateDivisionalChart(chart, 'D9');
      const gochara = calculateGochara(chart);
      const yogas = detectVedicYogas(chart);
      lines.push('');
      lines.push('#### Vedic Jyotish Timing, Yogas & Gochara');
      lines.push(
        `- **3-Level Vimshottari Period**: **${dasha.currentMahadasha.lord} MD** → **${dasha.currentAntardasha.lord} AD** → **${dasha.currentPratyantardasha.lord} PD** (${dasha.currentPratyantardasha.startDate} to ${dasha.currentPratyantardasha.endDate}).`,
      );
      lines.push(`- **Sade Sati**: ${gochara.sadeSatiStatus}.`);
      lines.push(
        `- **Navamsa (D9) Lagna**: **${d9.ascendantSignName} (${d9.ascendantVedicName})**.`,
      );
      if (yogas.length > 0) {
        lines.push(
          `- **Detected Yogas**: ${yogas.map((y) => `**${y.name}**`).join(', ')}.`,
        );
      }
    } else {
      lines.push('');
      lines.push('#### Annual Profection Timing');
      lines.push(
        `- **Age ${chart.annualProfection.age}**: **House ${chart.annualProfection.house} (${chart.annualProfection.sign})** — Time Lord of the Year is **${chart.annualProfection.timeLord}**.`,
      );
    }
    if (chart.upcomingTransits.length > 0) {
      lines.push('');
      lines.push('#### Upcoming 90-Day Exact Transit Peaks');
      for (const u of chart.upcomingTransits.slice(0, 4)) {
        lines.push(
          `- **${u.peakDate}**: Transit **${u.transitPlanet}** ${u.aspectName.toLowerCase()} natal **${u.natalPlanet}** (min orb ${u.exactOrb}°).`,
        );
      }
    }
    if (chart.transits.length > 0) {
      lines.push('');
      lines.push('#### Active Sky Transits');
      for (const tr of chart.transits.slice(0, 3)) {
        lines.push(
          `- **Transit ${tr.transitPlanet} in ${tr.transitSign}** ${tr.aspectName.toLowerCase()} natal **${tr.natalPlanet} in ${tr.natalSign}** (${tr.orb}° orb).`,
        );
      }
    }
    lines.push('');
    lines.push(
      '> *Running Local Celestial Engine. Add a Gemini or OpenAI-compatible API key in AI Settings for deep conversational synthesis.*',
    );
    return { content: lines.join('\n'), resonances };
  }

  if (mode === 'tarot' || mode === 'synthesis') {
    if (question?.trim()) {
      lines.push(`### Inquiry: "${question.trim()}"`);
      lines.push('');
    } else {
      lines.push(`### ${mode === 'synthesis' ? 'Astro-Tarot Observatory Synthesis' : 'Tarot Spread Interpretation'}`);
      lines.push('');
    }

    for (const item of cards) {
      const state = item.reversed ? 'Reversed' : 'Upright';
      const meaning = item.reversed ? item.card.meaningReversed : item.card.meaningUpright;
      const kws = (item.reversed ? item.card.keywordsReversed : item.card.keywordsUpright).join(' · ');
      lines.push(`**${item.positionName} — ${item.card.name} (${state})**`);
      lines.push(`*${item.card.astrology} · ${item.card.element} · ${kws}*`);
      lines.push(`${meaning}`);
      lines.push('');
    }

    if (mode === 'synthesis' && chart) {
      lines.push('#### Celestial Chart Alignment');
      if (resonances.length > 0) {
        for (const r of resonances) {
          lines.push(`- ${r}`);
        }
      } else {
        const sun = chart.planets.find((p) => p.planet === 'Sun')!;
        lines.push(
          `- Your **${tradition === 'western' ? sun.tropicalSign : sun.siderealSign} Sun** filters this spread through long-term purpose and deliberate action.`,
        );
      }
      lines.push('');
    }

    const majorCount = cards.filter((c) => c.card.arcana === 'Major').length;
    lines.push('#### Synthesis Takeaway');
    lines.push(
      majorCount >= Math.ceil(cards.length / 2)
        ? 'High Major Arcana density signals a pivotal karmic threshold rather than routine day-to-day noise—move deliberately and honor the bigger pattern.'
        : 'Minor Arcana dominance places the outcome squarely in your practical agency, habits, and day-to-day choices.',
    );
    lines.push('');
    lines.push(
      '> *Running Local Celestial Engine. Configure an AI provider in Settings to unlock full narrative synthesis.*',
    );

    return { content: lines.join('\n'), resonances };
  }

  if (mode === 'milan' && chart && req.partnerChart && req.milanResult) {
    const m = req.milanResult;
    lines.push(
      `### Kundli Milan: ${chart.input.name} & ${req.partnerChart.input.name}`,
    );
    lines.push('');
    lines.push(
      `**Ashtakoota Score**: **${m.totalPoints} / ${m.maxPoints}** — *${m.verdict}*`,
    );
    lines.push('');
    for (const k of m.kootas) {
      lines.push(
        `- **${k.name}** (${k.points}/${k.maxPoints}): ${k.personA} × ${k.personB} — ${k.note}`,
      );
    }
    lines.push('');
    lines.push('#### Mangal Dosha Assessment');
    lines.push(
      `- **${chart.input.name}**: ${m.mangalDoshaA.hasDosha ? 'Present' : 'Absent'} (${m.mangalDoshaA.reason})`,
    );
    lines.push(
      `- **${req.partnerChart.input.name}**: ${m.mangalDoshaB.hasDosha ? 'Present' : 'Absent'} (${m.mangalDoshaB.reason})`,
    );
    lines.push('');
    lines.push(
      '> *Running Local Celestial Engine. Add a Gemini or OpenAI-compatible API key in AI Settings for deeper D9 & Dasha relationship synthesis.*',
    );
    return { content: lines.join('\n'), resonances };
  }

  if ((mode === 'daily' || mode === 'monthly') && chart) {
    const fc = req.forecastContext ?? buildForecastContext(chart, mode);
    const dashaParts = fc.activeDashaLine.split('/').map((s) => s.trim().split(' ')[0]);
    const mdLord = dashaParts[0] || 'Saturn';
    const adLord = dashaParts[1] || mdLord;
    const pdLord = dashaParts[2] || adLord;
    const mdTheme = PLANET_EVENT_THEMES[mdLord] ?? 'long-term growth';
    const pdTheme = PLANET_EVENT_THEMES[pdLord] ?? 'immediate focus';
    const moonHouseInfo =
      HOUSE_EVENT_DOMAINS[
        tradition === 'western' ? fc.moonHouseFromAsc : fc.moonHouseFromMoon
      ] ?? HOUSE_EVENT_DOMAINS[1];
    const profHouseInfo =
      HOUSE_EVENT_DOMAINS[chart.annualProfection.house] ?? HOUSE_EVENT_DOMAINS[1];

    if (mode === 'daily') {
      lines.push(`### Daily Prediction for ${chart.input.name} (${fc.startDate})`);
      lines.push('');
      lines.push('#### What to Expect Today');
      lines.push(
        `Today’s Moon spotlights **${moonHouseInfo.area}**, bringing ${moonHouseInfo.events}. ` +
          (fc.taraBala.quality === 'Auspicious'
            ? `With an **auspicious ${fc.taraBala.name}** day, conversations, tasks, and initiatives move forward with noticeably less friction.`
            : fc.taraBala.quality === 'Caution'
              ? `Because today carries a **${fc.taraBala.name}** rhythm, small delays, miscommunications, or extra scrutiny are possible—slow down and ${moonHouseInfo.caution}.`
              : `Under **${fc.taraBala.name}**, your personal mood and priorities take center stage; trust your own pacing rather than forcing external validation.`),
      );
      lines.push('');
      lines.push('#### Career, Decisions & Relationships');
      lines.push(
        `- **Work & Action**: Under your **${mdLord}–${adLord}–${pdLord}** cycle, focus leans toward ${pdTheme}. Expect practical progress if you channel energy into ${profHouseInfo.events}.`,
      );
      lines.push(
        `- **Mood & Relationships**: ${fc.panchang.paksha} ${fc.panchang.tithiName} in **${fc.panchang.nakshatra}** sets a ${
          fc.moonHouseFromMoon === 1 || fc.moonHouseFromMoon === 5 || fc.moonHouseFromMoon === 7 || fc.moonHouseFromMoon === 11
            ? 'warm, socially receptive tone—good for reaching out to trusted friends or allies.'
            : 'more inward, observant tone—listen closely before reacting in close conversations.'
        }`,
      );

      if (chart.transits.length > 0) {
        lines.push('');
        lines.push('#### Specific Events Triggered by Today’s Transits');
        for (const t of chart.transits.slice(0, 3)) {
          const natalP = chart.planets.find((p) => p.planet === t.natalPlanet);
          const houseNum = natalP
            ? tradition === 'western'
              ? natalP.houseWestern
              : natalP.houseVedic
            : 1;
          lines.push(
            `- **${t.transitPlanet} ${t.aspectName} ${t.natalPlanet}**: ${describeTransitEvent(t.transitPlanet, t.natalPlanet, t.aspectName, houseNum)}`,
          );
        }
      }

      lines.push('');
      lines.push('#### Best Move Today');
      lines.push(
        fc.taraBala.quality === 'Caution'
          ? `Prioritize finishing pending tasks, verify numbers/schedules, and ${moonHouseInfo.caution}.`
          : `Lean into ${moonHouseInfo.events}; take one concrete step you’ve been postponing while momentum is supportive.`,
      );
    } else {
      lines.push(
        `### 30-Day Monthly Forecast for ${chart.input.name} (${fc.startDate} → ${fc.endDate})`,
      );
      lines.push('');
      lines.push('#### Overall Story of the Month');
      lines.push(
        `This month blends your overarching **${mdLord}** theme (${mdTheme}) with immediate **${pdLord}** activation (${pdTheme}), while your **Age ${chart.annualProfection.age} Profection** keeps **${profHouseInfo.area}** active. Expect recurring situations involving ${profHouseInfo.events}.`,
      );
      lines.push('');
      lines.push('#### Expected Events & Turning Points (Next 30 Days)');
      if (fc.upcomingPeaks.length > 0) {
        for (const u of fc.upcomingPeaks.slice(0, 8)) {
          const h = tradition === 'western' ? u.natalHouseWestern : u.natalHouseVedic;
          lines.push(
            `- **Around ${u.peakDate}** (*${u.transitPlanet} ${u.aspectName} ${u.natalPlanet}*): ${describeTransitEvent(u.transitPlanet, u.natalPlanet, u.aspectName, h)}`,
          );
        }
      } else {
        lines.push(
          `- A steadier, self-paced 30 days with no abrupt inner-planet shocks—progress comes through consistent daily execution in **${profHouseInfo.area.toLowerCase()}**.`,
        );
      }

      if (fc.activeSubPeriods.length > 0) {
        lines.push('');
        lines.push('#### Shifting Moods & Sub-Period Windows');
        for (const pd of fc.activeSubPeriods) {
          const theme = PLANET_EVENT_THEMES[pd.lord] ?? 'steady focus';
          lines.push(
            `- **${pd.startDate} → ${pd.endDate} (${pd.lord} Phase)**: Events tilt toward ${theme}.`,
          );
        }
      }

      const gochara = calculateGochara(chart);
      const favCount = gochara.transits.filter((g) => g.favorable).length;
      lines.push('');
      lines.push('#### Monthly Life-Area Outlook');
      lines.push(
        `- **Career & Finances**: ${favCount >= 4 ? 'Supportive Gochara momentum favors pitching ideas, negotiating terms, and closing milestones.' : 'Mixed planetary weather favors steady execution, disciplined spending, and avoiding rushed commitments.'}`,
      );
      lines.push(
        `- **Relationships & Well-being**: ${gochara.sadeSatiStatus.startsWith('Active') ? 'With Sade Sati active, protect emotional boundaries and prioritize honest, patient communication.' : 'Lean on reliable allies and keep your daily routines grounded so stress stays low.'}`,
      );
    }
    lines.push('');
    lines.push(
      '> *Generated by Local Celestial Engine. Add a Gemini or OpenAI-compatible API key in AI Engine Settings for custom conversational deep dives.*',
    );
    return { content: lines.join('\n'), resonances };
  }

  if (mode === 'numerology' && chart) {
    const num = calculateNumerologyProfile(chart.input);
    lines.push(`### Numerology Blueprint for ${num.name}`);
    lines.push('');
    lines.push(`- **Driver / Psychic (Mulank):** **${num.driverNumber}** (${num.driverRuler}) — ${num.driverTrait}`);
    lines.push(`- **Life Path / Destiny (Bhagyank):** **${num.lifePathNumber}** (${num.lifePathRuler}) — ${num.lifePathStory}`);
    lines.push(`- **Chaldean Name Number:** **${num.nameAnalysis.chaldeanCompound}/${num.nameAnalysis.chaldeanRoot}** (*${num.nameAnalysis.harmonyVerdict}*) — ${num.nameAnalysis.harmonyNote}`);
    lines.push('');
    lines.push('#### Life Areas & Timing');
    lines.push(`- **Career & Job:** ${num.lifeGuidance.careerAndJob}`);
    lines.push(`- **Love & Relationships:** ${num.lifeGuidance.loveAndRelationships}`);
    lines.push(`- **Education & Skills:** ${num.lifeGuidance.educationAndSkills}`);
    lines.push(`- **Money & Decisions:** ${num.lifeGuidance.moneyAndDecisions}`);
    lines.push('');
    lines.push(`#### Current Timing: ${num.personalYearSummary}`);
    if (num.missingNumbers.length > 0) {
      lines.push('');
      lines.push('#### Lo Shu Balance Notes');
      for (const m of num.missingNumbers.slice(0, 3)) {
        lines.push(`- **Missing ${m.digit}:** ${m.impact} *Tip:* ${m.practicalRemedy}`);
      }
    }
    lines.push('');
    lines.push(
      '> *Generated by Local Celestial Engine. Configure or connect an AI model in AI Engine Settings for custom deep numerology narrative.*',
    );
    return { content: lines.join('\n'), resonances };
  }

  // chat fallback — intelligent topic-aware local chart + Dasha + Numerology response
  if (chart) {
    const q = (question ?? '').toLowerCase();
    const dasha = calculateVimshottariDasha(chart);
    const num = calculateNumerologyProfile(chart.input);
    const mdTheme = PLANET_EVENT_THEMES[dasha.currentMahadasha.lord] ?? 'steady development';
    const adTheme = PLANET_EVENT_THEMES[dasha.currentAntardasha.lord] ?? 'practical momentum';

    if (/(career|job|work|promotion|business|switch)/.test(q)) {
      const d10 = calculateDivisionalChart(chart, 'D10');
      const tenthPlanets = chart.planets.filter((p) => p.houseVedic === 10).map((p) => p.planet);
      return {
        content: `### Career & Job Outlook for ${chart.input.name}\n\n- **Active Career Timing:** You are in **${dasha.currentMahadasha.lord} / ${dasha.currentAntardasha.lord} Dasha** (${dasha.currentAntardasha.startDate} → ${dasha.currentAntardasha.endDate}), blending ${mdTheme} with ${adTheme}.\n- **Dashamsa (D10) Rising:** **${d10.ascendantSignName}**${tenthPlanets.length > 0 ? `, backed natally by **${tenthPlanets.join(', ')}** in House 10` : ''}.\n- **Numerology Guidance:** ${num.lifeGuidance.careerAndJob}\n- **Personal Year ${num.personalYear} Strategy:** Focus on completing one standout deliverable or role transition cleanly during peak transit dates rather than forcing rushed changes.`,
        resonances,
      };
    }

    if (/(love|marriage|relationship|partner|dating)/.test(q)) {
      const d9 = calculateDivisionalChart(chart, 'D9');
      const venus = chart.planets.find((p) => p.planet === 'Venus')!;
      return {
        content: `### Love & Marriage Outlook for ${chart.input.name}\n\n- **Navamsa (D9) & Venus:** **${d9.ascendantSignName}** rises in your D9 marriage chart, with **Venus in ${venus.siderealSign} (House ${venus.houseVedic})**.\n- **Active Dasha Influence:** **${dasha.currentMahadasha.lord} → ${dasha.currentAntardasha.lord} → ${dasha.currentPratyantardasha.lord}** (${dasha.currentPratyantardasha.startDate} → ${dasha.currentPratyantardasha.endDate}).\n- **Numerology Fit:** ${num.lifeGuidance.loveAndRelationships}`,
        resonances,
      };
    }

    return {
      content: `### Answer for ${chart.input.name}\n\n- **Current Chapter:** **${dasha.currentMahadasha.lord} / ${dasha.currentAntardasha.lord} / ${dasha.currentPratyantardasha.lord}** Dasha (${dasha.currentPratyantardasha.startDate} → ${dasha.currentPratyantardasha.endDate}) combining ${mdTheme} and ${adTheme}.\n- **Numerology Cycle:** Personal Year **${num.personalYear}** (Driver ${num.driverNumber} / Life Path ${num.lifePathNumber}).\n- **Practical Takeaway:** ${num.personalYearSummary}`,
      resonances,
    };
  }

  lines.push(
    `Based on your active ${tradition} context${cards.length ? ` and ${cards.length} drawn card(s)` : ''}: focus on aligning your next concrete step with the clearest signal in your spread. Connect a Gemini, Groq, or OpenAI-compatible model in AI Settings for deeper conversational dialogue.`,
  );
  return { content: lines.join('\n'), resonances };
}
