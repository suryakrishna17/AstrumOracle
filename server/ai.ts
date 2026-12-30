import type {
  AiConfig,
  NatalChart,
  OracleReadingRequest,
  OracleReadingResponse,
} from '../shared/types.js';
import { calculateNumerologyProfile } from '../shared/numerologyEngine.js';
import {
  findAstroTarotResonances,
  generateLocalOracleReading,
} from '../shared/synthesisEngine.js';
import { formatDegree } from '../shared/astrologyEngine.js';
import {
  buildForecastContext,
  calculateAshtakavarga,
  calculateDivisionalChart,
  calculateGochara,
  calculateVarshaphal,
  calculateVimshottariDasha,
  detectVedicYogas,
} from '../shared/vedicEngine.js';
import { sanitizeErrorMessage, validateExternalAiBaseUrl } from './security.js';

const SYSTEM_PROMPT = `You are Astrum Oracle, an erudite, grounded, and psychologically perceptive astrologer and tarot synthesizer.
You combine technical astronomical accuracy (degrees, houses, nakshatras, aspects, transits) with classical Tarot symbolism (Golden Dawn correspondences, upright/reversed nuances).
Guidelines:
- Write for someone who does NOT necessarily know how to read astrological charts or tarot spreads. Whenever you reference a placement, house, aspect, or Dasha, immediately translate it into plain English describing real-world traits, situations, and likely events.
- Lead with a clear "Scenario Deduction / Bottom Line" in everyday language before breaking down details.
- Be specific to the exact placements, houses, aspects, transits, and cards provided. Never invent placements not present in the context.
- Avoid fatalistic doom or vague fluff; offer clear, actionable psychological insight, timing awareness, and grounded synthesis.
- Structure responses cleanly with concise markdown headings and bullet points.
- When both Birth Chart and Tarot Cards are provided, explicitly weave how the cards' astrological rulers resonate with the user's natal placements and transits.`;

function summarizeChartContext(chart: NatalChart, tradition: 'western' | 'vedic'): string {
  const isW = tradition === 'western';
  const asc = isW
    ? `${chart.ascendantSignWestern} ${formatDegree(chart.ascendantDegreeWestern)}`
    : `${chart.ascendantSignVedic} (${chart.ascendantVedicName}) ${formatDegree(chart.ascendantDegreeVedic)} — ${chart.ascendantNakshatra} Pada ${chart.ascendantPada}`;

  const planets = chart.planets
    .map((p) => {
      const sign = isW ? p.tropicalSign : `${p.siderealSign} (${p.vedicSignName})`;
      const deg = formatDegree(isW ? p.tropicalDegree : p.siderealDegree);
      const house = isW ? `WS H${p.houseWestern} / Placidus H${p.housePlacidus}` : `House ${p.houseVedic}`;
      const nak = isW ? '' : ` [${p.nakshatra} P${p.nakshatraPada}, Lord: ${p.nakshatraLord}]`;
      const flags = [
        p.retrograde ? 'Rx' : '',
        p.dignity !== 'Neutral' ? p.dignity : '',
        p.combust ? 'Combust' : '',
      ]
        .filter(Boolean)
        .join(', ');
      return `- ${p.planet}: ${sign} ${deg}, ${house}${flags ? ` (${flags})` : ''}${nak}`;
    })
    .join('\n');

  const aspects = chart.aspects
    .slice(0, 8)
    .map((a) => `- ${a.planetA} ${a.aspectName} ${a.planetB} (orb ${a.orb}°, ${a.harmony})`)
    .join('\n');

  const transits = chart.transits
    .slice(0, 6)
    .map(
      (t) =>
        `- Transit ${t.transitPlanet} in ${t.transitSign} ${t.aspectName} Natal ${t.natalPlanet} in ${t.natalSign} (orb ${t.orb}°)`,
    )
    .join('\n');

  const upcoming = chart.upcomingTransits
    .slice(0, 8)
    .map(
      (u) =>
        `- ${u.peakDate}: Transit ${u.transitPlanet} (${u.transitSign}) ${u.aspectName} Natal ${u.natalPlanet} (H${isW ? u.natalHouseWestern : u.natalHouseVedic}, min orb ${u.exactOrb}°)`,
    )
    .join('\n');

  const vedicDetails = isW
    ? `Annual Profection: Age ${chart.annualProfection.age} → House ${chart.annualProfection.house} (${chart.annualProfection.sign}), Time Lord: ${chart.annualProfection.timeLord}`
    : (() => {
        const dasha = calculateVimshottariDasha(chart);
        const d9 = calculateDivisionalChart(chart, 'D9');
        const d10 = calculateDivisionalChart(chart, 'D10');
        const gochara = calculateGochara(chart);
        const yogas = detectVedicYogas(chart);
        const av = calculateAshtakavarga(chart);
        const vp = calculateVarshaphal(chart);
        const ascIdx = Math.floor(chart.ascendantSidereal / 30) % 12;
        const houseBindus = Array.from({ length: 12 }, (_, h) => {
          const sIdx = (ascIdx + h) % 12;
          return `H${h + 1}:${av.sarvashtakavarga[sIdx]}`;
        }).join(' ');
        return [
          `Vimshottari 3-Level Dasha: ${dasha.currentMahadasha.lord} MD (${dasha.currentMahadasha.startDate}..${dasha.currentMahadasha.endDate}) / ${dasha.currentAntardasha.lord} AD (${dasha.currentAntardasha.startDate}..${dasha.currentAntardasha.endDate}) / ${dasha.currentPratyantardasha.lord} PD (${dasha.currentPratyantardasha.startDate}..${dasha.currentPratyantardasha.endDate})`,
          `Navamsa (D9) Lagna: ${d9.ascendantSignName} (${d9.ascendantVedicName}) | Dashamsa (D10) Lagna: ${d10.ascendantSignName} (${d10.ascendantVedicName})`,
          `Varshaphal (${vp.year}): Lagna ${vp.varshaLagnaSign}, Muntha in ${vp.munthaSign} (House ${vp.munthaHouse}), Solar Return ${vp.solarReturnLocalIso}`,
          `Sarvashtakavarga Bindus by House: ${houseBindus}`,
          `Sade Sati Status: ${gochara.sadeSatiStatus}`,
          `Gochara: ${gochara.transits.map((g) => `${g.planet} H${g.houseFromMoon} Moon / H${g.houseFromLagna} Lagna (${g.favorable ? 'Fav' : 'Mindful'})`).join(', ')}`,
          yogas.length > 0
            ? `Detected Classical Yogas: ${yogas.map((y) => `${y.name} [${y.planets.join('+')}]`).join('; ')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');
      })();

  return [
    `Subject: ${chart.input.name} | Birth: ${chart.input.date} ${chart.input.time} (${chart.input.city})`,
    `Tradition: ${isW ? 'Western (Tropical, Whole Sign + Placidus)' : `Vedic (Sidereal True Lahiri ${chart.ayanamsa}°, True Node, Rashi Bhava)`}`,
    `Ascendant: ${asc} | Midheaven: ${chart.midheavenSignWestern} ${formatDegree(chart.midheavenDegreeWestern)}`,
    vedicDetails,
    `Element Balance: Fire ${chart.elementBalance.Fire}, Earth ${chart.elementBalance.Earth}, Air ${chart.elementBalance.Air}, Water ${chart.elementBalance.Water}`,
    `Planetary Positions:\n${planets}`,
    aspects ? `Key Natal Aspects:\n${aspects}` : '',
    transits ? `Active Sky Transits (Today):\n${transits}` : '',
    upcoming ? `Upcoming 90-Day Exact Transit Peaks:\n${upcoming}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildUserPrompt(req: OracleReadingRequest, resonances: string[]): string {
  const parts: string[] = [`Mode: ${req.mode.toUpperCase()} (${req.tradition} tradition)`];

  if (req.question?.trim()) {
    parts.push(`User Question / Intention: "${req.question.trim()}"`);
  }

  if (req.chart) {
    parts.push(`--- BIRTH CHART & TRANSITS ---\n${summarizeChartContext(req.chart, req.tradition)}`);
  }

  if (req.partnerChart && req.milanResult) {
    parts.push(`--- PARTNER CHART ---\n${summarizeChartContext(req.partnerChart, 'vedic')}`);
    const m = req.milanResult;
    parts.push(
      `--- ASHTAKOOTA KUNDLI MILAN (${m.totalPoints}/${m.maxPoints}: ${m.verdict}) ---\n` +
        m.kootas
          .map((k) => `- ${k.name}: ${k.points}/${k.maxPoints} (${k.personA} × ${k.personB})`)
          .join('\n') +
        `\nMangal Dosha A: ${m.mangalDoshaA.reason}\nMangal Dosha B: ${m.mangalDoshaB.reason}`,
    );
  }

  if (req.cards && req.cards.length > 0) {
    const cardList = req.cards
      .map((c) => {
        const state = c.reversed ? 'REVERSED' : 'UPRIGHT';
        const kw = (c.reversed ? c.card.keywordsReversed : c.card.keywordsUpright).join(', ');
        return `- ${c.positionName} (${c.positionMeaning}): ${c.card.name} [${state}] | Correspondence: ${c.card.astrology} (${c.card.element}) | Keywords: ${kw}`;
      })
      .join('\n');
    parts.push(`--- DRAWN TAROT SPREAD (${req.spreadType ?? 'custom'}) ---\n${cardList}`);
  }

  if (resonances.length > 0) {
    parts.push(`--- DETECTED ASTRO-TAROT RESONANCES ---\n${resonances.map((r) => `- ${r}`).join('\n')}`);
  }

  if ((req.mode === 'daily' || req.mode === 'monthly') && req.chart) {
    const fc = req.forecastContext ?? buildForecastContext(req.chart, req.mode);
    parts.push(
      [
        `--- ${req.mode.toUpperCase()} FORECAST WINDOW (${fc.startDate} to ${fc.endDate}) ---`,
        `Panchang: ${fc.panchang.vara}, ${fc.panchang.paksha} ${fc.panchang.tithiName}, ${fc.panchang.nakshatra} P${fc.panchang.nakshatraPada}, ${fc.panchang.yoga} Yoga, ${fc.panchang.karana} Karana`,
        `Tara Bala: #${fc.taraBala.number} ${fc.taraBala.name} (${fc.taraBala.quality})`,
        `Moon Transit: ${fc.moonTransitSign} (H${fc.moonHouseFromAsc} from Lagna, H${fc.moonHouseFromMoon} from Natal Moon)`,
        `Active Dasha: ${fc.activeDashaLine}`,
        fc.activeSubPeriods.length > 0
          ? `Monthly Pratyantardasha Windows:\n${fc.activeSubPeriods.map((p) => `- ${p.lord}: ${p.startDate}..${p.endDate}`).join('\n')}`
          : '',
        fc.upcomingPeaks.length > 0
          ? `Exact Transit Peaks in Window:\n${fc.upcomingPeaks.map((u) => `- ${u.peakDate}: ${u.transitPlanet} ${u.aspectName} Natal ${u.natalPlanet} (${u.exactOrb}° orb)`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  if ((req.mode === 'numerology' || req.mode === 'chat') && req.chart) {
    const num = calculateNumerologyProfile(req.chart.input);
    const activePlanes = num.planes.filter((p) => p.complete).map((p) => p.name);
    const missing = num.missingNumbers.map((m) => m.digit).join(', ') || 'None';
    parts.push(
      [
        `--- VEDIC (CHALDEAN & LO SHU) + PYTHAGOREAN NUMEROLOGY PROFILE ---`,
        `Driver / Mulank: ${num.driverNumber} (${num.driverRuler})`,
        `Life Path / Bhagyank: ${num.lifePathNumber} (Root ${num.lifePathRoot}, ${num.lifePathRuler})`,
        `Chaldean Name Number ("${num.nameAnalysis.rawName}"): ${num.nameAnalysis.chaldeanCompound}/${num.nameAnalysis.chaldeanRoot} (${num.nameAnalysis.harmonyVerdict})`,
        `Pythagorean Expression: ${num.nameAnalysis.pythagoreanExpression} | Soul Urge: ${num.nameAnalysis.soulUrge} | Personality: ${num.nameAnalysis.personality}`,
        `Active Lo Shu Planes: ${activePlanes.join(', ') || 'Balanced spread'} | Missing Lo Shu Digits: ${missing}`,
        `Timing Cycle: Personal Year ${num.personalYear}, Personal Month ${num.personalMonth}, Personal Day ${num.personalDay}`,
        `Friendly Numbers: ${num.compatibility.friendly.join(', ')} | Avoid Numbers: ${num.compatibility.avoid.join(', ') || 'None'}`,
      ].join('\n'),
    );
  }

  if (req.mode === 'natal') {
    parts.push(
      'Provide a deeply insightful natal & current-transit reading covering Core Triad, Psychological/Karmic Strengths, Growth Edge, and Near-Term Timing.',
    );
  } else if (req.mode === 'tarot') {
    parts.push(
      'Provide a cohesive reading weaving each card position together into a clear narrative arc and practical guidance.',
    );
  } else if (req.mode === 'synthesis') {
    parts.push(
      'Synthesize the Tarot spread directly through the lens of the user’s natal chart, houses, and active transits. Explain how the detected resonances amplify the message and conclude with clear next steps.',
    );
  } else if (req.mode === 'milan') {
    parts.push(
      'Provide a balanced, modern Jyotish Kundli Milan compatibility reading evaluating the 36-point Ashtakoota score, strong/sensitive Kootas (especially Nadi, Bhakoot, Graha Maitri), Mangal Dosha context, Navamsa (D9) synergy, and active Dasha alignment.',
    );
  } else if (req.mode === 'daily') {
    parts.push(
      'Do NOT just list technical Dasha, Panchang, or planet names. Translate the Tara Bala, Moon transit house, Panchang, active Pratyantardasha, and today’s transits into concrete, plain-English descriptions of real-world events, situations, opportunities, and potential friction likely to occur today across: 1) What to Expect Today, 2) Career, Money & Decisions, 3) Relationships & Mood, and 4) Best Move / What to Watch Out For.',
    );
  } else if (req.mode === 'monthly') {
    parts.push(
      'Do NOT just list technical Dasha dates or transit orbs. Translate each Pratyantardasha shift and each dated transit peak (citing exact YYYY-MM-DD dates) into concrete descriptions of real-world events, turning points, opportunities, and challenges likely to unfold across the next 30 days—organized into: 1) Overall Story of the Month, 2) Dated Turning Points & Likely Events, 3) Career & Finances, 4) Relationships & Personal Energy, and 5) Monthly Strategy.',
    );
  } else if (req.mode === 'numerology') {
    parts.push(
      'Synthesize the person’s Driver (Mulank), Life Path (Bhagyank), Chaldean Name compatibility, Lo Shu grid planes/missing digits, and current Personal Year/Month/Day into plain-English guidance covering: 1) Core Personality & Strengths, 2) Career, Job & Business Direction, 3) Love, Marriage & Relationships, 4) Education, Finances & Name Alignment, and 5) This Year’s Practical Action Plan.',
    );
  } else if (req.mode === 'chat') {
    parts.push(
      'Answer the user’s direct question concisely (around 220–380 words, always finishing your final thought cleanly) in plain English using their chart placements, active Dashas (exact dates), Navamsa D9 / Dashamsa D10, upcoming 90-day transit peaks, and Numerology cycles (and drawn Tarot cards if present). Lead with a clear Bottom-Line Answer followed by short bullet points and concrete timing.',
    );
  }

  return parts.join('\n\n');
}

async function callGemini(
  apiKey: string,
  model: string,
  userPrompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
): Promise<string> {
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(25000),
    redirect: 'error',
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.75, maxOutputTokens: 2600 },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API ${res.status}: ${sanitizeErrorMessage(text)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) throw new Error('Empty response from Gemini API');
  return reply;
}

async function callOpenAiCompatible(
  apiKey: string,
  baseUrl: string,
  model: string,
  userPrompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
): Promise<string> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const endpoint = cleanBase.endsWith('/chat/completions')
    ? cleanBase
    : `${cleanBase}/chat/completions`;

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history,
    { role: 'user', content: userPrompt },
  ];

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: 0.75,
    max_tokens: 2800,
  };
  if (model.startsWith('openai/gpt-oss-')) {
    payload.reasoning_effort = 'low';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(25000),
    redirect: 'error',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI-compatible API ${res.status}: ${sanitizeErrorMessage(text)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Empty response from OpenAI-compatible endpoint');
  return reply;
}

export const WORKERS_AI_DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';

export interface WorkersAiBinding {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
}

export interface AiEnvConfig {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENAI_API_KEY?: string;
  AI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  WORKERS_AI_MODEL?: string;
  AI?: WorkersAiBinding;
}

export interface OracleExecutionOptions {
  allowLocalBaseUrl?: boolean;
}

function getRuntimeEnv(env?: AiEnvConfig): AiEnvConfig {
  if (env) return env;
  const nodeProcess = (globalThis as { process?: { env?: AiEnvConfig } }).process;
  return nodeProcess?.env ?? {};
}

export function resolveProvider(
  aiConfig?: AiConfig,
  env?: AiEnvConfig,
  options?: OracleExecutionOptions,
) {
  const runtimeEnv = getRuntimeEnv(env);
  const clientKey = aiConfig?.apiKey?.trim() || '';
  const looksLikeOpenAiKey =
    clientKey.startsWith('gsk_') || clientKey.startsWith('sk-') || Boolean(aiConfig?.baseUrl?.trim());

  const geminiKey =
    (aiConfig?.provider === 'gemini' ? clientKey : '') ||
    (aiConfig?.provider === 'auto' && clientKey && !looksLikeOpenAiKey ? clientKey : '') ||
    runtimeEnv.GEMINI_API_KEY ||
    '';

  const openaiKey =
    (aiConfig?.provider === 'openai-compatible' ? clientKey : '') ||
    (aiConfig?.provider === 'auto' && looksLikeOpenAiKey ? clientKey : '') ||
    runtimeEnv.OPENAI_API_KEY ||
    '';

  const isGroqKey = openaiKey.startsWith('gsk_');
  const rawClientBase = aiConfig?.baseUrl?.trim();
  const openaiBase = rawClientBase
    ? validateExternalAiBaseUrl(rawClientBase, Boolean(options?.allowLocalBaseUrl))
    : runtimeEnv.AI_BASE_URL?.trim() ||
      (isGroqKey ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1');

  const isGroq = isGroqKey || openaiBase.includes('api.groq.com');
  return { geminiKey, openaiKey, openaiBase, isGroq, runtimeEnv };
}

async function callWorkersAi(
  ai: WorkersAiBinding,
  model: string,
  userPrompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
): Promise<string> {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history,
    { role: 'user', content: userPrompt },
  ];
  const raw = (await ai.run(model, {
    messages,
    temperature: 0.72,
    max_tokens: 1600,
  })) as {
    response?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };

  const reply =
    raw?.response?.trim() ||
    raw?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Empty response from Cloudflare Workers AI');
  return reply;
}

function encodeSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function extractWorkersAiDelta(payloadText: string): string {
  if (!payloadText || payloadText === '[DONE]') return '';
  try {
    const parsed = JSON.parse(payloadText) as {
      response?: string;
      choices?: Array<{ delta?: { content?: string } }>;
    };
    return parsed.response ?? parsed.choices?.[0]?.delta?.content ?? '';
  } catch {
    return '';
  }
}

export function createOracleSseStream(
  req: OracleReadingRequest,
  env?: AiEnvConfig,
  options?: OracleExecutionOptions,
): ReadableStream<Uint8Array> {
  const resonances =
    req.chart && req.cards && req.cards.length > 0
      ? findAstroTarotResonances(req.chart, req.cards, req.tradition)
      : [];
  const pref = req.aiConfig?.provider ?? 'auto';

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendMeta = (engine: OracleReadingResponse['engine'], modelUsed: string) => {
        controller.enqueue(encodeSseEvent('meta', { engine, modelUsed, resonances }));
      };
      const sendDelta = (text: string) => {
        if (text) controller.enqueue(encodeSseEvent('delta', { text }));
      };

      try {
        const { geminiKey, openaiKey, runtimeEnv } = resolveProvider(req.aiConfig, env, options);
        // Stream directly via Cloudflare Workers AI when active and no explicit API key overrides
        const canUseWorkersAi =
          Boolean(runtimeEnv.AI) &&
          (pref === 'workers-ai' || (pref === 'auto' && !geminiKey && !openaiKey && !req.aiConfig?.baseUrl));

        if (canUseWorkersAi && runtimeEnv.AI) {
          const model =
            req.aiConfig?.model?.trim() ||
            runtimeEnv.WORKERS_AI_MODEL?.trim() ||
            WORKERS_AI_DEFAULT_MODEL;
          const userPrompt = buildUserPrompt(req, resonances);
          const messages = [
            { role: 'system', content: SYSTEM_PROMPT },
            ...(req.history ?? []),
            { role: 'user', content: userPrompt },
          ];
          const aiStream = await runtimeEnv.AI.run(model, {
            messages,
            stream: true,
            temperature: 0.72,
            max_tokens: 1600,
          });

          if (aiStream instanceof ReadableStream) {
            sendMeta('cloudflare-workers-ai', model);
            const reader = (aiStream as ReadableStream<Uint8Array>).getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split(/\r?\n/);
              buffer = lines.pop() ?? '';
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                sendDelta(extractWorkersAiDelta(trimmed.slice(5).trim()));
              }
            }
            controller.enqueue(encodeSseEvent('done', {}));
            controller.close();
            return;
          }
        }

        // Unified non-native-stream path (Gemini / OpenAI-compatible / Local Celestial fallback)
        const result = await runOracleReading(req, env, options);
        sendMeta(result.engine, result.modelUsed);
        const chunks = result.content.match(/[\s\S]{1,64}/g) ?? [result.content];
        for (const chunk of chunks) {
          sendDelta(chunk);
        }
        controller.enqueue(encodeSseEvent('done', {}));
        controller.close();
      } catch (err) {
        const msg = sanitizeErrorMessage(
          err instanceof Error ? err.message : 'Streaming oracle failed.',
        );
        const local = generateLocalOracleReading(req);
        sendMeta('local-celestial', 'Local Celestial Engine (Fallback)');
        sendDelta(`${local.content}\n\n> *Stream fallback notice: ${msg}*`);
        controller.enqueue(encodeSseEvent('done', {}));
        controller.close();
      }
    },
  });
}

export async function runOracleReading(
  req: OracleReadingRequest,
  env?: AiEnvConfig,
  options?: OracleExecutionOptions,
): Promise<OracleReadingResponse> {
  const resonances =
    req.chart && req.cards && req.cards.length > 0
      ? findAstroTarotResonances(req.chart, req.cards, req.tradition)
      : [];

  const pref = req.aiConfig?.provider ?? 'auto';
  if (pref === 'local') {
    const local = generateLocalOracleReading(req);
    return {
      content: local.content,
      engine: 'local-celestial',
      modelUsed: 'Local Celestial Engine',
      resonances: local.resonances,
    };
  }

  try {
    const { geminiKey, openaiKey, openaiBase, isGroq, runtimeEnv } = resolveProvider(
      req.aiConfig,
      env,
      options,
    );
    const userPrompt = buildUserPrompt(req, resonances);
    const history = req.history ?? [];
    const errors: string[] = [];

    if ((pref === 'gemini' || pref === 'auto') && geminiKey) {
      const model = req.aiConfig?.model?.trim() || runtimeEnv.GEMINI_MODEL || 'gemini-2.5-flash';
      try {
        const content = await callGemini(geminiKey, model, userPrompt, history);
        return { content, engine: 'gemini', modelUsed: model, resonances };
      } catch (err) {
        if (pref === 'gemini') throw err;
        errors.push(sanitizeErrorMessage(err instanceof Error ? err.message : 'Gemini failed'));
      }
    }

    if ((pref === 'openai-compatible' || pref === 'auto') && (openaiKey || req.aiConfig?.baseUrl)) {
      const explicitModel = req.aiConfig?.model?.trim() || runtimeEnv.OPENAI_MODEL?.trim();
      const candidates = explicitModel
        ? [explicitModel]
        : isGroq
          ? ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant']
          : ['gpt-4o-mini'];

      let lastErr: unknown;
      for (const model of candidates) {
        try {
          const content = await callOpenAiCompatible(openaiKey, openaiBase, model, userPrompt, history);
          return { content, engine: 'openai-compatible', modelUsed: model, resonances };
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : '';
          if (!msg.includes('404') && !msg.includes('model_not_found')) {
            break;
          }
        }
      }
      if (pref === 'openai-compatible') throw lastErr;
      errors.push(sanitizeErrorMessage(lastErr instanceof Error ? lastErr.message : 'OpenAI-compatible failed'));
    }

    if ((pref === 'workers-ai' || pref === 'auto') && runtimeEnv.AI) {
      const model =
        req.aiConfig?.model?.trim() ||
        runtimeEnv.WORKERS_AI_MODEL?.trim() ||
        WORKERS_AI_DEFAULT_MODEL;
      const content = await callWorkersAi(runtimeEnv.AI, model, userPrompt, history);
      return { content, engine: 'cloudflare-workers-ai', modelUsed: model, resonances };
    }

    if (errors.length > 0) {
      throw new Error(errors.join(' | '));
    }
  } catch (err) {
    const message = sanitizeErrorMessage(
      err instanceof Error ? err.message : 'Unknown AI error',
    );
    const local = generateLocalOracleReading(req);
    return {
      content: `${local.content}\n\n> *AI provider fallback notice: ${message}*`,
      engine: 'local-celestial',
      modelUsed: 'Local Celestial Engine (Fallback)',
      resonances: local.resonances,
    };
  }

  const local = generateLocalOracleReading(req);
  return {
    content: local.content,
    engine: 'local-celestial',
    modelUsed: 'Local Celestial Engine',
    resonances: local.resonances,
  };
}
