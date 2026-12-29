import type {
  BirthInput,
  LoShuPlane,
  NumerologyNameAnalysis,
  NumerologyProfile,
} from './types.js';

const MASTER_NUMBERS = new Set([11, 22, 33]);

const CHALDEAN_MAP: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

const PYTHAGOREAN_MAP: Record<string, number> = {
  A: 1, J: 1, S: 1,
  B: 2, K: 2, T: 2,
  C: 3, L: 3, U: 3,
  D: 4, M: 4, V: 4,
  E: 5, N: 5, W: 5,
  F: 6, O: 6, X: 6,
  G: 7, P: 7, Y: 7,
  H: 8, Q: 8, Z: 8,
  I: 9, R: 9,
};

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

interface NumberArchetype {
  ruler: string;
  archetype: string;
  driverTrait: string;
  lifePathStory: string;
  career: string;
  love: string;
  education: string;
  money: string;
  personalYearTheme: string;
  friendly: number[];
  neutral: number[];
  avoid: number[];
  colors: string[];
  days: string[];
  missingImpact: string;
  missingRemedy: string;
}

export const NUMBER_ARCHETYPES: Record<number, NumberArchetype> = {
  1: {
    ruler: 'Sun',
    archetype: 'The Pioneer & Leader',
    driverTrait: 'Independent, original, decisive, and drawn to taking initiative rather than following crowds.',
    lifePathStory: 'Your path rewards self-reliance, clear leadership, and building something with your own stamp on it.',
    career: 'Excels in management, entrepreneurship, product ownership, civil/tech leadership, and autonomous roles.',
    love: 'Loyal and protective when respected; needs a partner who gives room for ambition without power struggles.',
    education: 'Learns fastest through hands-on ownership, goal setting, and competitive challenges.',
    money: 'Steady wealth builds when you back your own primary skill instead of chasing scattered side bets.',
    personalYearTheme: 'Fresh starts, bold pivots, and launching new chapters in career or personal direction.',
    friendly: [1, 2, 3, 5, 9],
    neutral: [4, 7],
    avoid: [6, 8],
    colors: ['Gold', 'Copper', 'Warm Amber'],
    days: ['Sunday', 'Monday'],
    missingImpact: 'Occasional hesitation to speak up or put yourself forward in new settings.',
    missingRemedy: 'Practice clear written self-expression and set one non-negotiable solo morning goal.',
  },
  2: {
    ruler: 'Moon',
    archetype: 'The Diplomat & Empath',
    driverTrait: 'Intuitive, cooperative, emotionally perceptive, and skilled at reading rooms and building trust.',
    lifePathStory: 'Your path grows through partnerships, negotiation, creative sensitivity, and emotional intelligence.',
    career: 'Shines in HR, consulting, healthcare, design, counseling, hospitality, and collaborative team roles.',
    love: 'Deeply romantic and attentive; thrives on reassurance and calm dialogue rather than harsh conflict.',
    education: 'Thrives with calm study routines, study partners, and concept-mapping rather than stressful cramming.',
    money: 'Collaborative income and patient saving outperform aggressive high-stress speculation.',
    personalYearTheme: 'Patience, key partnerships, teamwork, diplomacy, and allowing plans to mature steadily.',
    friendly: [1, 2, 3, 5],
    neutral: [4, 6, 7],
    avoid: [8, 9],
    colors: ['Pearl White', 'Silver', 'Soft Cream'],
    days: ['Monday', 'Friday'],
    missingImpact: 'Can unintentionally overlook subtle emotional cues or try too hard to handle everything alone.',
    missingRemedy: 'Pause to listen before replying in close relationships and keep hydration/sleep steady.',
  },
  3: {
    ruler: 'Jupiter',
    archetype: 'The Communicator & Strategist',
    driverTrait: 'Expressive, optimistic, structured thinker who loves learning, teaching, and growing bigger visions.',
    lifePathStory: 'Your path expands through knowledge, clear communication, mentorship, and creative self-expression.',
    career: 'Strong fit for teaching, law, advisory, marketing, software architecture, media, and finance.',
    love: 'Warm, witty, and loyal; happiest with a partner who shares humor, values, and lifelong curiosity.',
    education: 'Natural aptitude for higher studies, certifications, exams, languages, and broad conceptual mastery.',
    money: 'Advisory skills, intellectual property, and steady ethical investments bring reliable prosperity.',
    personalYearTheme: 'Visibility, social expansion, creative output, networking wins, and upbeat momentum.',
    friendly: [1, 2, 3, 5, 7],
    neutral: [6, 9],
    avoid: [4, 8],
    colors: ['Saffron Gold', 'Soft Yellow', 'Cream'],
    days: ['Thursday', 'Tuesday'],
    missingImpact: 'Self-doubt around creative expression or holding ideas back instead of sharing them.',
    missingRemedy: 'Journal daily, teach or publish what you learn, and protect dedicated time for creative thinking.',
  },
  4: {
    ruler: 'Rahu (Uranus)',
    archetype: 'The Architect & Reformer',
    driverTrait: 'Practical, analytical, unconventional, and determined to build rock-solid systems from scratch.',
    lifePathStory: 'Your path turns disciplined effort and original thinking into durable long-term achievements.',
    career: 'Ideal for engineering, systems design, data/analytics, architecture, research, and operations.',
    love: 'Shows love through reliability and loyalty rather than flashy gestures; benefits from voicing warmth aloud.',
    education: 'Excels in STEM, structured coursework, problem sets, and building repeatable daily habits.',
    money: 'Long-term wealth grows through systematic budgeting and steady skill equity rather than shortcuts.',
    personalYearTheme: 'Laying foundations, organizing work routines, upgrading skills, and disciplined building.',
    friendly: [1, 5, 6, 7],
    neutral: [2, 8],
    avoid: [3, 9],
    colors: ['Electric Blue', 'Charcoal', 'Slate'],
    days: ['Saturday', 'Wednesday'],
    missingImpact: 'Ideas can stay abstract unless anchored in a calendar, checklist, or physical routine.',
    missingRemedy: 'Use time-blocked calendars, clean workspace habits, and concrete step-by-step milestones.',
  },
  5: {
    ruler: 'Mercury',
    archetype: 'The Catalyst & Connector',
    driverTrait: 'Quick-witted, adaptable, persuasive, and happiest where travel, learning, and variety intersect.',
    lifePathStory: 'Your path brings growth through adaptability, commerce, communication, and smart calculated leaps.',
    career: 'Thrives in sales, product management, marketing, tech startups, trading, journalism, and travel-linked jobs.',
    love: 'Playful and engaging; needs mental stimulation, freedom, and fresh experiences together.',
    education: 'Fast learner across multiple topics—strongest when pairing curiosity with single-task focus blocks.',
    money: 'Multiple income streams, negotiation skills, and commerce come naturally if impulse spending is checked.',
    personalYearTheme: 'Change, mobility, job switches, fresh contacts, travel, and exciting new opportunities.',
    friendly: [1, 3, 5, 6],
    neutral: [2, 4, 7, 8, 9],
    avoid: [],
    colors: ['Emerald', 'Cyan', 'Mint'],
    days: ['Wednesday', 'Friday'],
    missingImpact: 'Restlessness or friction when life changes too fast without a centered core.',
    missingRemedy: 'Practice single-task focus blocks and keep communication calm during sudden schedule shifts.',
  },
  6: {
    ruler: 'Venus',
    archetype: 'The Harmonizer & Creator',
    driverTrait: 'Warm, aesthetic, family-minded, and naturally gifted at creating comfort, beauty, and loyalty.',
    lifePathStory: 'Your path flourishes through meaningful relationships, design/craft, service, and balanced prosperity.',
    career: 'Excels in UI/UX, design, luxury/media, wellness, finance, hospitality, and relationship-driven roles.',
    love: 'Deeply romantic and devoted; happiest in affectionate, stable partnerships built on mutual care.',
    education: 'Learns best in harmonious spaces and through visual, human-centered, or artistic projects.',
    money: 'Attracted to quality and comfort—strong earning power when paired with conscious saving.',
    personalYearTheme: 'Home, love, family commitments, domestic upgrades, and warmer social harmony.',
    friendly: [4, 5, 6, 8],
    neutral: [2, 3, 7, 9],
    avoid: [1],
    colors: ['Iridescent White', 'Pastel Pink', 'Sky Blue'],
    days: ['Friday', 'Wednesday'],
    missingImpact: 'Tendency to push work ahead of rest, family warmth, or welcoming home atmosphere.',
    missingRemedy: 'Schedule dedicated family/partner evenings and bring beauty or calm order into your room.',
  },
  7: {
    ruler: 'Ketu (Neptune)',
    archetype: 'The Seeker & Analyst',
    driverTrait: 'Reflective, intuitive, research-oriented, and motivated to uncover deeper truth beyond surface noise.',
    lifePathStory: 'Your path brings mastery through specialization, research, independent thought, and quiet wisdom.',
    career: 'Suited for research, cybersecurity, AI/data science, strategy, medicine, psychology, and deep craft.',
    love: 'Private and soulful; values deep trust, quiet companionship, and partners who respect personal space.',
    education: 'Built for deep research, higher degrees, technical mastery, and independent problem solving.',
    money: 'Specialty expertise and high-trust niche work pay better than noisy high-volume hustles.',
    personalYearTheme: 'Reflection, skill refinement, research, strategic planning, and clarifying priorities.',
    friendly: [1, 3, 5, 6],
    neutral: [2, 4, 7],
    avoid: [8, 9],
    colors: ['Violet', 'Indigo', 'Smoky Quartz'],
    days: ['Monday', 'Sunday'],
    missingImpact: 'May rush ahead practically without pausing to examine inner motives or long-term meaning.',
    missingRemedy: 'Build 15 minutes of daily quiet reflection or review before committing to big decisions.',
  },
  8: {
    ruler: 'Saturn',
    archetype: 'The Executive & Builder',
    driverTrait: 'Resilient, fair-minded, ambitious, and capable of turning patient effort into serious authority.',
    lifePathStory: 'Your path rewards integrity, endurance, financial mastery, and taking responsibility at scale.',
    career: 'Strong match for finance, real estate, engineering leadership, law, operations, and executive roles.',
    love: 'Slow to open up, deeply dependable once committed; flourishes with partners who appreciate steady loyalty.',
    education: 'May take steady persistence early on, then achieves standout mastery through discipline and practice.',
    money: 'Strong capacity for large-scale wealth and asset building when grounded in patience and clean ethics.',
    personalYearTheme: 'Career recognition, harvest of past work, financial decisions, and stepping into authority.',
    friendly: [4, 5, 6, 8],
    neutral: [7],
    avoid: [1, 2, 3, 9],
    colors: ['Obsidian Black', 'Midnight Blue', 'Dark Purple'],
    days: ['Saturday', 'Friday'],
    missingImpact: 'Can feel ungrounded with financial administration, deadlines, or pacing big ambitions.',
    missingRemedy: 'Review weekly finances cleanly, keep promises on time, and focus on steady step-by-step habits.',
  },
  9: {
    ruler: 'Mars',
    archetype: 'The Humanitarian & Warrior',
    driverTrait: 'Courageous, compassionate, energetic, and driven to champion meaningful causes and bold action.',
    lifePathStory: 'Your path culminates in broad impact, decisive courage, generosity, and turning experience into wisdom.',
    career: 'Fits defense/sports, medicine, NGO/impact leadership, engineering execution, media, and crisis leadership.',
    love: 'Passionate and fiercely loyal; healthiest when fiery honesty is balanced with patience.',
    education: 'Learns through active practice, sprints, debate, and tackling big, meaningful problems.',
    money: 'Generous by nature; wealth holds strongest when automated savings protect against impulsive generosity.',
    personalYearTheme: 'Completion, releasing stale commitments, tying up loose ends, and preparing a clean slate.',
    friendly: [1, 3, 5, 9],
    neutral: [6],
    avoid: [2, 4, 7, 8],
    colors: ['Crimson', 'Coral', 'Warm Rose'],
    days: ['Tuesday', 'Thursday'],
    missingImpact: 'Can sometimes struggle with follow-through, compassion boundaries, or finishing final 10%.',
    missingRemedy: 'Channel physical energy through regular exercise and consciously close out one open task daily.',
  },
};

const MASTER_DESCRIPTIONS: Record<number, string> = {
  11: 'Master Number 11 (2 root): Heightened intuition, inspiring communication, and visionary sensitivity.',
  22: 'Master Number 22 (4 root): Master Builder — turning ambitious, visionary ideas into real-world institutions.',
  33: 'Master Number 33 (6 root): Master Teacher — creative mentorship, service, and uplifting community impact.',
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function reduceDigits(n: number, preserveMaster = false): number {
  let val = Math.abs(Math.trunc(n));
  if (val === 0) return 0;
  while (val > 9) {
    if (preserveMaster && MASTER_NUMBERS.has(val)) return val;
    val = String(val)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return val;
}

function sumStringDigits(str: string): number {
  return str
    .replace(/\D/g, '')
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

export function analyzeNameVibration(
  rawName: string,
  driverNumber: number,
  lifePathRoot: number,
): NumerologyNameAnalysis {
  const letters = rawName.toUpperCase().replace(/[^A-Z]/g, '').split('');

  let chaldeanCompound = 0;
  let pythTotal = 0;
  let vowelTotal = 0;
  let consonantTotal = 0;

  for (const ch of letters) {
    chaldeanCompound += CHALDEAN_MAP[ch] ?? 0;
    const pv = PYTHAGOREAN_MAP[ch] ?? 0;
    pythTotal += pv;
    if (VOWELS.has(ch)) vowelTotal += pv;
    else consonantTotal += pv;
  }

  const chaldeanRoot = letters.length > 0 ? reduceDigits(chaldeanCompound, false) : 0;
  const pythagoreanExpression = letters.length > 0 ? reduceDigits(pythTotal, true) : 0;
  const pythagoreanRoot = reduceDigits(pythagoreanExpression, false);
  const soulUrge = letters.length > 0 ? reduceDigits(vowelTotal, true) : 0;
  const personality = letters.length > 0 ? reduceDigits(consonantTotal, true) : 0;

  if (chaldeanRoot === 0) {
    return {
      rawName,
      chaldeanCompound: 0,
      chaldeanRoot: 0,
      pythagoreanExpression: 0,
      pythagoreanRoot: 0,
      soulUrge: 0,
      personality: 0,
      harmonyVerdict: 'Neutral',
      harmonyNote: 'Enter alphabetic letters in your name to calculate Chaldean & Pythagorean vibration.',
    };
  }

  const driverArch = NUMBER_ARCHETYPES[driverNumber];
  const lpArch = NUMBER_ARCHETYPES[lifePathRoot];
  const friendlyBoth =
    driverArch.friendly.includes(chaldeanRoot) && lpArch.friendly.includes(chaldeanRoot);
  const friendlyOne =
    driverArch.friendly.includes(chaldeanRoot) || lpArch.friendly.includes(chaldeanRoot);
  const avoidsAny =
    driverArch.avoid.includes(chaldeanRoot) || lpArch.avoid.includes(chaldeanRoot);

  let harmonyVerdict: NumerologyNameAnalysis['harmonyVerdict'] = 'Neutral';
  let harmonyNote = `Chaldean name root ${chaldeanRoot} (${NUMBER_ARCHETYPES[chaldeanRoot].ruler}) sits neutrally alongside Driver ${driverNumber} and Life Path ${lifePathRoot}.`;

  if (friendlyBoth) {
    harmonyVerdict = 'Strong Harmony';
    harmonyNote = `Chaldean name ${chaldeanCompound}/${chaldeanRoot} (${NUMBER_ARCHETYPES[chaldeanRoot].ruler}) aligns smoothly with both Driver ${driverNumber} and Life Path ${lifePathRoot}.`;
  } else if (avoidsAny && !friendlyOne) {
    harmonyVerdict = 'Needs Adjustment';
    harmonyNote = `Chaldean name ${chaldeanCompound}/${chaldeanRoot} (${NUMBER_ARCHETYPES[chaldeanRoot].ruler}) creates mild friction with Driver ${driverNumber} / Life Path ${lifePathRoot} — balancing colors/days or testing a subtle spelling tweak can help.`;
  } else if (friendlyOne) {
    harmonyVerdict = 'Strong Harmony';
    harmonyNote = `Chaldean name ${chaldeanCompound}/${chaldeanRoot} supports your core birth numbers cleanly.`;
  }

  return {
    rawName,
    chaldeanCompound,
    chaldeanRoot,
    pythagoreanExpression,
    pythagoreanRoot,
    soulUrge,
    personality,
    harmonyVerdict,
    harmonyNote,
  };
}

export function calculateNumerologyProfile(
  input: Pick<BirthInput, 'name' | 'date'>,
  referenceDate: Date = new Date(),
): NumerologyProfile {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : '2000-01-01';
  const [yStr, mStr, dStr] = safeDate.split('-');
  const day = Number(dStr);
  const month = Number(mStr);

  // Driver / Psychic (Mulank): 1-9 from day of birth
  const driverNumber = reduceDigits(day, false) || 1;
  // Life Path / Destiny (Bhagyank): full birth date reduced preserving 11/22/33
  const lifePathNumber = reduceDigits(sumStringDigits(safeDate), true) || 1;
  const lifePathRoot = reduceDigits(lifePathNumber, false) || 1;

  const driverArch = NUMBER_ARCHETYPES[driverNumber];
  const lpArch = NUMBER_ARCHETYPES[lifePathRoot];

  const nameAnalysis = analyzeNameVibration(input.name || 'Astrum Seeker', driverNumber, lifePathRoot);

  // Lo Shu Grid (digits 1..9 from YYYY-MM-DD + Driver & Life Path boost if standard Vedic Lo Shu, we track pure date counts cleanly)
  const loShuCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const ch of `${dStr}${mStr}${yStr}`) {
    const num = Number(ch);
    if (num >= 1 && num <= 9) loShuCounts[num] += 1;
  }

  const missingNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .filter((d) => loShuCounts[d] === 0)
    .map((d) => ({
      digit: d,
      impact: NUMBER_ARCHETYPES[d].missingImpact,
      practicalRemedy: NUMBER_ARCHETYPES[d].missingRemedy,
    }));

  const planeDefs: Array<{ name: string; digits: [number, number, number]; meaning: string }> = [
    { name: 'Mental Plane', digits: [4, 9, 2], meaning: 'Sharp intellect, memory, analytical clarity, and strategic thinking.' },
    { name: 'Emotional Plane', digits: [3, 5, 7], meaning: 'Heart-centered intuition, emotional expression, and deep empathy.' },
    { name: 'Practical Plane', digits: [8, 1, 6], meaning: 'Grounded execution, financial judgment, and turning ideas into results.' },
    { name: 'Thought Arrow', digits: [4, 3, 8], meaning: 'Strong planning ability, forethought, and organizing complex details.' },
    { name: 'Willpower Arrow', digits: [9, 5, 1], meaning: 'High persistence and determination to push through setbacks.' },
    { name: 'Action Arrow', digits: [2, 7, 6], meaning: 'Swift physical/creative follow-through once a decision is made.' },
    { name: 'Raj Yoga (Golden)', digits: [4, 5, 6], meaning: 'Rare Lo Shu balance of structure, balance, and material comfort.' },
    { name: 'Silver Plane', digits: [2, 5, 8], meaning: 'Steady accumulation of property, stability, and long-term security.' },
  ];

  const planes: LoShuPlane[] = planeDefs.map((p) => ({
    ...p,
    complete: p.digits.every((d) => loShuCounts[d] > 0),
  }));

  // Personal Year / Month / Day
  const curYear = referenceDate.getUTCFullYear();
  const curMonth = referenceDate.getUTCMonth() + 1;
  const curDay = referenceDate.getUTCDate();

  const yearSum = sumStringDigits(String(curYear));
  const personalYear = reduceDigits(reduceDigits(month, false) + reduceDigits(day, false) + yearSum, false) || 1;
  const personalMonth = reduceDigits(personalYear + curMonth, false) || 1;
  const personalDay = reduceDigits(personalMonth + curDay, false) || 1;

  const pyArch = NUMBER_ARCHETYPES[personalYear];

  const monthByMonth = Array.from({ length: 12 }, (_, idx) => {
    const mDate = new Date(Date.UTC(curYear, curMonth - 1 + idx, 1));
    const mNum = mDate.getUTCMonth() + 1;
    const mYear = mDate.getUTCFullYear();
    const mPy =
      mYear === curYear
        ? personalYear
        : reduceDigits(reduceDigits(month, false) + reduceDigits(day, false) + sumStringDigits(String(mYear)), false) || 1;
    const num = reduceDigits(mPy + mNum, false) || 1;
    return {
      monthLabel: `${MONTH_NAMES[mNum - 1]} ${mYear}`,
      number: num,
      theme: NUMBER_ARCHETYPES[num].personalYearTheme,
    };
  });

  const masterNote = MASTER_NUMBERS.has(lifePathNumber)
    ? ` ${MASTER_DESCRIPTIONS[lifePathNumber]}`
    : '';

  return {
    name: input.name,
    date: safeDate,
    driverNumber,
    lifePathNumber,
    lifePathRoot,
    driverRuler: driverArch.ruler,
    lifePathRuler: lpArch.ruler,
    driverTrait: driverArch.driverTrait,
    lifePathStory: `${lpArch.lifePathStory}${masterNote}`,
    nameAnalysis,
    loShuCounts,
    missingNumbers,
    planes,
    personalYear,
    personalMonth,
    personalDay,
    personalYearSummary: `Personal Year ${personalYear} (${pyArch.ruler}): ${pyArch.personalYearTheme} Today's Personal Day ${personalDay} favors ${NUMBER_ARCHETYPES[personalDay].driverTrait.toLowerCase()}`,
    monthByMonth,
    lifeGuidance: {
      careerAndJob: `${lpArch.career} With Driver ${driverNumber} (${driverArch.ruler}), your day-to-day edge is: ${driverArch.driverTrait}`,
      loveAndRelationships: lpArch.love,
      educationAndSkills: lpArch.education,
      moneyAndDecisions: lpArch.money,
    },
    compatibility: {
      friendly: Array.from(new Set([...driverArch.friendly, ...lpArch.friendly])).sort((a, b) => a - b),
      neutral: lpArch.neutral,
      avoid: lpArch.avoid,
      luckyColors: Array.from(new Set([...driverArch.colors, ...lpArch.colors])).slice(0, 4),
      luckyDays: Array.from(new Set([...driverArch.days, ...lpArch.days])).slice(0, 3),
    },
  };
}
