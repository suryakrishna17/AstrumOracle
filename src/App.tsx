import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Eye,
  FileText,
  Hash,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Shuffle,
  Sparkles,
  SunMoon,
  Trash2,
  X,
} from 'lucide-react';
import { calculateNatalChart, formatDegree } from '../shared/astrologyEngine';
import {
  HOUSE_PLAIN_NAMES,
  deduceAspectMeaning,
  deduceChartScenario,
  deducePlanetMeaning,
  deduceUpcomingPeakPrediction,
} from '../shared/chartDeduction';
import { findAstroTarotResonances } from '../shared/synthesisEngine';
import { drawTarotSpread, SPREAD_DEFINITIONS } from '../shared/tarotDeck';
import { buildForecastContext } from '../shared/vedicEngine';
import type {
  AiConfig,
  AstrologyTradition,
  BirthInput,
  DrawnTarotCard,
  JournalEntry,
  OracleReadingRequest,
  OracleReadingResponse,
  PlanetPosition,
  SpreadType,
} from '../shared/types';
import { AiSettingsModal } from './components/AiSettingsModal';
import { AskOraclePanel } from './components/AskOraclePanel';
import { CosmicPulseCard } from './components/CosmicPulseCard';
import { IridescentBackdrop } from './components/IridescentBackdrop';
import { AstroidEmblem, IridescentSplitCta } from './components/IridescentCta';
import { LocationSearchField } from './components/LocationSearchField';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { NatalWheelSvg } from './components/NatalWheelSvg';
import { NumerologyTab } from './components/NumerologyTab';
import { TarotCardView } from './components/TarotCardView';
import { TarotDeckFan } from './components/TarotDeckFan';
import { VedicJyotishTab } from './components/VedicJyotishTab';
import { isValidYmd } from '../shared/astrologyEngine';
import { encodeChartShareUrl, decodeChartShareHash, downloadCosmicCardPng, openPrintableObservatoryReport } from './utils/shareReport';
import {
  loadAiConfig,
  loadJournal,
  loadProfiles,
  saveAiConfig,
  saveJournal,
  saveProfiles,
} from './utils/storage';

type TabId = 'observatory' | 'jyotish' | 'numerology' | 'tarot' | 'synthesis' | 'journal';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('observatory');
  const [tradition, setTradition] = useState<AstrologyTradition>(() => {
    const shared = typeof window !== 'undefined' ? decodeChartShareHash(window.location.hash) : null;
    return shared?.tradition ?? 'vedic';
  });
  const [proTelemetry, setProTelemetry] = useState(true);

  // Profiles & Natal Chart
  const [profiles, setProfiles] = useState<BirthInput[]>(() => loadProfiles());
  const [birthInput, setBirthInput] = useState<BirthInput>(() => {
    const shared = typeof window !== 'undefined' ? decodeChartShareHash(window.location.hash) : null;
    return shared?.input ?? loadProfiles()[0];
  });
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetPosition | null>(null);
  const [westernHouseSystem, setWesternHouseSystem] = useState<'whole-sign' | 'placidus'>('whole-sign');
  const [showBiWheel, setShowBiWheel] = useState(true);
  const [transitOffsetDays, setTransitOffsetDays] = useState(0);

  const safeInput: BirthInput = useMemo(
    () => ({
      ...birthInput,
      date: isValidYmd(birthInput.date) ? birthInput.date : '2000-01-01',
      time: /^\d{2}:\d{2}$/.test(birthInput.time) ? birthInput.time : '12:00',
      latitude: Number.isFinite(birthInput.latitude)
        ? Math.max(-89.9, Math.min(89.9, birthInput.latitude))
        : 28.6139,
      longitude: Number.isFinite(birthInput.longitude)
        ? Math.max(-180, Math.min(180, birthInput.longitude))
        : 77.209,
      timezoneOffsetHours: Number.isFinite(birthInput.timezoneOffsetHours)
        ? birthInput.timezoneOffsetHours
        : 0,
    }),
    [birthInput],
  );

  const transitDate = useMemo(
    () => new Date(Date.now() + transitOffsetDays * 24 * 3600 * 1000),
    [transitOffsetDays],
  );

  const chart = useMemo(() => calculateNatalChart(safeInput), [safeInput]);
  const transitSkyChart = useMemo(
    () => (showBiWheel ? calculateNatalChart(safeInput, transitDate) : null),
    [safeInput, transitDate, showBiWheel],
  );
  const deduction = useMemo(
    () => deduceChartScenario(chart, tradition),
    [chart, tradition],
  );

  // Tarot State
  const [spreadType, setSpreadType] = useState<SpreadType>('three-card');
  const [allowReversals, setAllowReversals] = useState(true);
  const [fanMode, setFanMode] = useState(false);
  const [question, setQuestion] = useState('');
  const [drawnCards, setDrawnCards] = useState<DrawnTarotCard[]>(() =>
    drawTarotSpread('three-card', true),
  );
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(() => new Set([0, 1, 2]));
  const [inspectedCard, setInspectedCard] = useState<DrawnTarotCard | null>(null);

  useEffect(() => {
    const shared = decodeChartShareHash(window.location.hash);
    if (shared) {
      setSavedNotice(`Loaded shared chart: ${shared.input.name}`);
      const timer = setTimeout(() => setSavedNotice(null), 3000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  // AI Oracle & Settings
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadingOracle, setLoadingOracle] = useState(false);
  const [oracleError, setOracleError] = useState<string | null>(null);
  const [natalReading, setNatalReading] = useState<OracleReadingResponse | null>(null);
  const [forecastReading, setForecastReading] = useState<{
    horizon: 'daily' | 'monthly';
    res: OracleReadingResponse;
  } | null>(null);
  const [tarotReading, setTarotReading] = useState<OracleReadingResponse | null>(null);
  const [synthesisReading, setSynthesisReading] = useState<OracleReadingResponse | null>(null);

  const dailySnapshot = useMemo(
    () => buildForecastContext(chart, 'daily'),
    [chart],
  );
  const monthlySnapshot = useMemo(
    () => buildForecastContext(chart, 'monthly'),
    [chart],
  );

  // Follow-up Chat inside Synthesis
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [chatPrompt, setChatPrompt] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);

  // Journal
  const [journal, setJournal] = useState<JournalEntry[]>(() => loadJournal());
  const [journalFilter, setJournalFilter] = useState<'all' | JournalEntry['mode']>('all');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const liveResonances = useMemo(
    () => findAstroTarotResonances(chart, drawnCards, tradition),
    [chart, drawnCards, tradition],
  );

  const sun = chart.planets.find((p) => p.planet === 'Sun')!;
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const activeSelectedPlanet = useMemo(
    () =>
      selectedPlanet
        ? chart.planets.find((p) => p.planet === selectedPlanet.planet) ?? null
        : null,
    [chart.planets, selectedPlanet],
  );

  useEffect(() => {
    setSelectedPlanet(null);
    setNatalReading(null);
    setForecastReading(null);
    setSynthesisReading(null);
    setOracleError(null);
    setChatHistory([]);
  }, [
    chart.utcIso,
    chart.ayanamsa,
    chart.input.nodeType,
    chart.input.latitude,
    chart.input.longitude,
  ]);

  async function callOracleApi(
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
  ): Promise<OracleReadingResponse> {
    setOracleError(null);
    const res = await fetch('/api/oracle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, aiConfig }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Oracle API failed (${res.status})`);
    }
    return (await res.json()) as OracleReadingResponse;
  }

  async function streamOracleApi(
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
    onProgress: (partial: OracleReadingResponse) => void,
  ): Promise<OracleReadingResponse> {
    setOracleError(null);
    const res = await fetch('/api/oracle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, aiConfig, stream: true }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Oracle API failed (${res.status})`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream') || !res.body) {
      const json = (await res.json()) as OracleReadingResponse;
      onProgress(json);
      return json;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let current: OracleReadingResponse = {
      content: '',
      engine: 'local-celestial',
      modelUsed: 'Streaming...',
      resonances: [],
    };

    const processSseBlock = (block: string) => {
      const lines = block.split(/\r?\n/);
      let evName = 'message';
      let dataStr = '';
      for (const l of lines) {
        if (l.startsWith('event:')) evName = l.slice(6).trim();
        if (l.startsWith('data:')) dataStr += l.slice(5).trim();
      }
      if (!dataStr) return;
      try {
        const parsed = JSON.parse(dataStr) as Record<string, unknown>;
        if (evName === 'meta') {
          current = {
            ...current,
            engine: parsed.engine as OracleReadingResponse['engine'],
            modelUsed: String(parsed.modelUsed ?? current.modelUsed),
            resonances: (parsed.resonances as string[] | undefined) ?? [],
          };
          onProgress(current);
        } else if (evName === 'delta') {
          current = {
            ...current,
            content: current.content + String(parsed.text ?? ''),
          };
          onProgress(current);
        }
      } catch {
        // Ignore malformed keepalive chunks
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        if (buffer.trim()) processSseBlock(buffer);
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        processSseBlock(block);
      }
    }
    return current;
  }

  async function handleRunNatalReading() {
    setLoadingOracle(true);
    try {
      await streamOracleApi(
        { mode: 'natal', tradition, chart },
        (partial) => setNatalReading(partial),
      );
    } catch (err) {
      setOracleError(err instanceof Error ? err.message : 'Unable to reach Oracle API.');
    } finally {
      setLoadingOracle(false);
    }
  }

  async function handleRunForecast(horizon: 'daily' | 'monthly') {
    setLoadingOracle(true);
    try {
      const forecastContext =
        horizon === 'daily' ? dailySnapshot : monthlySnapshot;
      await streamOracleApi(
        { mode: horizon, tradition, chart, forecastContext },
        (partial) => setForecastReading({ horizon, res: partial }),
      );
    } catch (err) {
      setOracleError(err instanceof Error ? err.message : 'Forecast request failed.');
    } finally {
      setLoadingOracle(false);
    }
  }

  async function handleRunTarotReading() {
    setRevealedIndices(new Set(drawnCards.map((_, i) => i)));
    setLoadingOracle(true);
    try {
      await streamOracleApi(
        { mode: 'tarot', tradition, spreadType, cards: drawnCards, question },
        (partial) => setTarotReading(partial),
      );
    } catch (err) {
      setOracleError(err instanceof Error ? err.message : 'Tarot reading failed.');
    } finally {
      setLoadingOracle(false);
    }
  }

  async function handleRunSynthesis() {
    setRevealedIndices(new Set(drawnCards.map((_, i) => i)));
    setLoadingOracle(true);
    setChatHistory([]);
    try {
      await streamOracleApi(
        { mode: 'synthesis', tradition, chart, spreadType, cards: drawnCards, question },
        (partial) => setSynthesisReading(partial),
      );
    } catch (err) {
      setOracleError(err instanceof Error ? err.message : 'Synthesis reading failed.');
    } finally {
      setLoadingOracle(false);
    }
  }

  async function handleSendChat() {
    const trimmed = chatPrompt.trim();
    if (!trimmed || loadingChat) return;
    const priorHistory = [...chatHistory];
    const nextHistory = [...chatHistory, { role: 'user' as const, content: trimmed }];
    setChatHistory(nextHistory);
    setChatPrompt('');
    setLoadingChat(true);

    try {
      const historyWithSynthesis = synthesisReading
        ? [
            { role: 'user' as const, content: 'Consider the Astro-Tarot synthesis reading you just gave me.' },
            { role: 'assistant' as const, content: synthesisReading.content.slice(0, 1800) },
            ...priorHistory,
          ]
        : priorHistory;

      const res = await streamOracleApi(
        {
          mode: 'chat',
          tradition,
          chart,
          spreadType,
          cards: drawnCards,
          question: trimmed,
          history: historyWithSynthesis,
        },
        (partial) => {
          setChatHistory([...nextHistory, { role: 'assistant', content: partial.content }]);
        },
      );
      setChatHistory([...nextHistory, { role: 'assistant', content: res.content }]);
    } catch (err) {
      setChatHistory(priorHistory);
      setChatPrompt(trimmed);
      setOracleError(err instanceof Error ? err.message : 'Oracle chat failed.');
    } finally {
      setLoadingChat(false);
    }
  }

  function handleDrawSpread(nextType: SpreadType = spreadType) {
    const nextCards = drawTarotSpread(nextType, allowReversals);
    setSpreadType(nextType);
    setDrawnCards(nextCards);
    setRevealedIndices(new Set());
    setTarotReading(null);
    setSynthesisReading(null);
    setChatHistory([]);
  }

  function handleSaveProfile() {
    const cleanName = birthInput.name.trim() || 'Unnamed Chart';
    const existingIdx = profiles.findIndex(
      (p) => p.id && p.id === birthInput.id,
    );
    const updatedProfile: BirthInput = {
      ...birthInput,
      id: birthInput.id || `profile-${Date.now()}`,
      name: cleanName,
    };
    const next =
      existingIdx >= 0
        ? profiles.map((p, i) => (i === existingIdx ? updatedProfile : p))
        : [...profiles, updatedProfile];
    setProfiles(next);
    setBirthInput(updatedProfile);
    saveProfiles(next);
    flashSaved(`Saved profile "${cleanName}"`);
  }

  function handleNewProfile() {
    setBirthInput({
      id: `profile-${Date.now()}`,
      name: 'New Chart',
      date: '2000-01-01',
      time: '12:00',
      city: 'New Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      timezoneOffsetHours: 5.5,
      nodeType: 'mean',
    });
  }

  function handleDeleteProfile() {
    if (profiles.length <= 1) return;
    const next = profiles.filter((p) => p.id !== birthInput.id);
    if (next.length === 0) return;
    setProfiles(next);
    setBirthInput(next[0]);
    saveProfiles(next);
    flashSaved('Removed saved profile');
  }

  function handleSaveReadingToJournal(
    mode: 'natal' | 'tarot' | 'synthesis' | 'milan' | 'daily' | 'monthly' | 'numerology' | 'chat',
    response: OracleReadingResponse,
    customTitle?: string,
  ) {
    const entry: JournalEntry = {
      id: `journal-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title:
        customTitle ??
        (mode === 'natal'
          ? `${birthInput.name} — ${tradition === 'western' ? 'Western' : 'Vedic'} Natal Reading`
          : mode === 'daily'
            ? `${birthInput.name} — Daily Prediction (${dailySnapshot.startDate})`
            : mode === 'monthly'
              ? `${birthInput.name} — 30-Day Monthly Forecast (${monthlySnapshot.startDate})`
              : mode === 'tarot'
                ? `${SPREAD_DEFINITIONS[spreadType].name}${question ? `: ${question}` : ''}`
                : `Synthesis: ${birthInput.name} × ${SPREAD_DEFINITIONS[spreadType].name}`),
      mode,
      tradition: mode === 'milan' ? 'vedic' : tradition,
      profileName: mode !== 'tarot' ? birthInput.name : undefined,
      question: question.trim() || undefined,
      spreadType: mode === 'tarot' || mode === 'synthesis' ? spreadType : undefined,
      cards:
        mode === 'tarot' || mode === 'synthesis'
          ? drawnCards.map((c) => ({
              name: c.card.name,
              reversed: c.reversed,
              positionName: c.positionName,
            }))
          : undefined,
      reading: response.content,
      engine: response.modelUsed,
      notes: '',
    };
    const next = [entry, ...journal];
    setJournal(next);
    saveJournal(next);
    flashSaved('Saved reading to Journal');
  }

  function flashSaved(msg: string) {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2600);
  }

  function handleExportJournal() {
    const blob = new Blob([JSON.stringify(journal, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrum-oracle-journal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredJournal =
    journalFilter === 'all'
      ? journal
      : journal.filter((j) => j.mode === journalFilter);

  return (
    <div className="relative min-h-screen bg-black pb-14 text-[#F5F7FA]">
      <IridescentBackdrop />

      {/* Fixed Minimal HUD Top Header inspired by Iridescent.AI */}
      <header className="sticky top-0 z-40 border-b border-white/15 bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-6 sm:py-3">
          {/* Geometric Wordmark + Emblem */}
          <div className="flex min-w-0 items-center gap-2.5">
            <AstroidEmblem className="h-5 w-5 shrink-0 text-white sm:h-6 sm:w-6" />
            <div className="min-w-0">
              <h1 className="font-display truncate text-xs font-bold tracking-[0.16em] text-white uppercase sm:text-base">
                ASTRUM.ORACLE
              </h1>
              <p className="font-data hidden text-[10px] tracking-wider text-[#9BA3B8] sm:block">
                EPHEMERIS · TAROT · AI SYNTHESIS
              </p>
            </div>
          </div>

          {/* Primary Navigation — single swipeable row on mobile/tablet, centered on desktop */}
          <nav
            className="no-scrollbar order-3 flex w-full items-center gap-1 overflow-x-auto pt-1 pb-0.5 lg:order-2 lg:w-auto lg:overflow-visible lg:p-0"
            aria-label="Main workspace tabs"
          >
            {(
              [
                { id: 'observatory', label: 'Natal Chart', icon: Compass },
                { id: 'jyotish', label: 'Vedic Jyotish', icon: SunMoon },
                { id: 'numerology', label: 'Numerology', icon: Hash },
                { id: 'tarot', label: 'Tarot Sanctum', icon: Layers },
                { id: 'synthesis', label: 'AI Synthesis', icon: Sparkles },
                { id: 'journal', label: `Journal (${journal.length})`, icon: BookOpen },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#22D3EE] focus:outline-none sm:min-h-[40px] sm:px-3 ${
                    active
                      ? 'bg-white text-black hover:bg-white hover:text-black font-semibold'
                      : 'text-[#CBD2E0] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tradition Toggle + Split CTA AI Settings */}
          <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
            <div
              className="flex rounded-md border border-white/20 bg-black p-0.5"
              role="group"
              aria-label="Astrology tradition"
            >
              {(['vedic', 'western'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTradition(mode)}
                  className={`min-h-[32px] cursor-pointer rounded px-2 font-data text-[10px] font-medium uppercase transition-colors sm:min-h-[34px] sm:px-2.5 sm:text-[11px] ${
                    tradition === mode
                      ? 'bg-white text-black font-semibold'
                      : 'text-[#9BA3B8] hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <IridescentSplitCta
              label="AI Engine"
              hoverLabel="Configure"
              onClick={() => setSettingsOpen(true)}
              aria-label="Configure AI Oracle Engine"
            />
          </div>
        </div>
      </header>

      {/* Iridescent Hero Observatory Telemetry Banner */}
      <section className="relative z-10 border-b border-white/15">
        <div className="mx-auto max-w-7xl px-3 pt-3 pb-4 sm:px-6 sm:pt-5 sm:pb-5">
          {/* 3-Column Spec Sheet Row */}
          <div className="font-data grid grid-cols-1 gap-1.5 border-b border-white/10 pb-2.5 text-[11px] tracking-wider text-[#C7CDD8] sm:grid-cols-3 sm:gap-2 sm:pb-3">
            <span className="truncate">
              ACTIVE CHART · <strong className="text-white">{birthInput.name.toUpperCase()}</strong>
            </span>
            <span className="sm:text-center">
              {tradition === 'western'
                ? 'TROPICAL EPHEMERIS · VSOP87'
                : `SIDEREAL ${chart.ayanamsaType.toUpperCase()} · ${chart.ayanamsa}°`}
            </span>
            <span className="text-[#67E8F9] sm:text-right">
              ☉ {(tradition === 'western' ? sun.tropicalSign : sun.siderealSign).toUpperCase()} · ☽{' '}
              {(tradition === 'western' ? moon.tropicalSign : moon.siderealSign).toUpperCase()} · ↑{' '}
              {(tradition === 'western' ? chart.ascendantSignWestern : chart.ascendantSignVedic).toUpperCase()}
            </span>
          </div>

          {/* Oversized Split Display Title + Structural Rule + Split CTA */}
          <div className="mt-4 space-y-2 sm:mt-5">
            <div className="overflow-hidden">
              <p className="reveal-word font-display text-xl font-bold tracking-[0.06em] text-white uppercase sm:text-4xl lg:text-5xl">
                CELESTIAL TELEMETRY
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
              <div className="flex min-w-[120px] flex-1 items-center gap-3 sm:min-w-[220px] sm:gap-4">
                <AstroidEmblem className="h-6 w-6 shrink-0 text-white sm:h-7 sm:w-7" />
                <div className="iridescent-hairline flex-1" />
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <div className="overflow-hidden">
                  <span
                    className="reveal-word font-display iridescent-text-gradient text-xl font-extrabold tracking-[0.08em] uppercase sm:text-4xl lg:text-5xl"
                    style={{ animationDelay: '120ms' }}
                  >
                    DECODED
                  </span>
                </div>
                <IridescentSplitCta
                  label={loadingOracle ? 'Reading...' : 'Read Chart'}
                  hoverLabel="Run Oracle"
                  disabled={loadingOracle}
                  onClick={() => {
                    setActiveTab('observatory');
                    handleRunNatalReading();
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Minimal Horizontal Spec Marquee Ticker */}
        <div className="overflow-hidden border-t border-white/10 bg-black/55 py-2">
          <div className="marquee-track font-display text-[11px] tracking-[0.26em] text-white/50 uppercase">
            <span className="px-6">
              ASTRUM ORACLE · WESTERN &amp; VEDIC EPHEMERIS · VIMSHOTTARI DASHA · ASHTAKAVARGA 337 · 78-CARD TAROT · PLAIN-ENGLISH DEDUCTION ·
            </span>
            <span aria-hidden="true" className="px-6">
              ASTRUM ORACLE · WESTERN &amp; VEDIC EPHEMERIS · VIMSHOTTARI DASHA · ASHTAKAVARGA 337 · 78-CARD TAROT · PLAIN-ENGLISH DEDUCTION ·
            </span>
          </div>
        </div>
      </section>

      {/* Toast Notice */}
      {savedNotice && (
        <div className="fixed right-3 bottom-3 left-3 z-50 rounded-lg border border-cyan-400/50 bg-black/95 px-4 py-2.5 text-center font-data text-xs font-medium text-[#67E8F9] shadow-2xl sm:right-6 sm:bottom-6 sm:left-auto sm:text-left">
          {savedNotice}
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 mx-auto mt-5 max-w-7xl px-3 sm:mt-6 sm:px-6">
        {oracleError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            <span>{oracleError}</span>
            <button
              type="button"
              onClick={() => setOracleError(null)}
              className="cursor-pointer rounded p-1 hover:bg-white/10"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {/* ==================== TAB 1: NATAL OBSERVATORY ==================== */}
        {activeTab === 'observatory' && (
          <div className="space-y-5">
            {/* Band 1: Birth Coordinates + Live Cosmic Life Pulse & Big Three (Matched Height Bento) */}
            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
              <div className="min-w-0 flex flex-col lg:col-span-5">
                <div className="celestial-glass flex flex-1 flex-col justify-between rounded-xl p-4 sm:p-5">
                  <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                  <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                    Birth Coordinates
                  </h2>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <select
                      aria-label="Saved birth profiles"
                      value={birthInput.id ?? ''}
                      onChange={(e) => {
                        const found = profiles.find((p) => p.id === e.target.value);
                        if (found) setBirthInput(found);
                      }}
                      className="min-h-[36px] max-w-[190px] min-w-0 rounded-lg border border-white/20 bg-black px-2.5 text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                    >
                      {profiles.map((p) => (
                        <option key={p.id ?? p.name} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleNewProfile}
                      title="New birth profile"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 text-[#CBD2E0] hover:border-cyan-400 hover:text-cyan-300"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDeleteProfile}
                        title="Delete selected profile"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 text-[#CBD2E0] hover:border-rose-400/50 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="profile-name">
                      Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={birthInput.name}
                      onChange={(e) => setBirthInput({ ...birthInput, name: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="birth-date">
                      Birth Date
                    </label>
                    <input
                      id="birth-date"
                      type="date"
                      value={birthInput.date}
                      onChange={(e) => setBirthInput({ ...birthInput, date: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-white/20 bg-black px-3 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="birth-time">
                      Birth Time (24h)
                    </label>
                    <input
                      id="birth-time"
                      type="time"
                      value={birthInput.time}
                      onChange={(e) => setBirthInput({ ...birthInput, time: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-white/20 bg-black px-3 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-[#A3ACBE]">
                      Birth Place (Any city, town, or village worldwide)
                    </label>
                    <LocationSearchField
                      value={birthInput.city}
                      date={birthInput.date}
                      time={birthInput.time}
                      onTextChange={(city) => setBirthInput({ ...birthInput, city })}
                      onSelect={(place) =>
                        setBirthInput({
                          ...birthInput,
                          city: place.admin1
                            ? `${place.name}, ${place.admin1}`
                            : place.name,
                          latitude: place.latitude,
                          longitude: place.longitude,
                          timezoneOffsetHours: place.timezoneOffsetHours,
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="birth-lat">
                        Latitude (°N)
                      </label>
                      <input
                        id="birth-lat"
                        type="number"
                        step="0.0001"
                        value={Number.isFinite(birthInput.latitude) ? birthInput.latitude : 0}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBirthInput({
                            ...birthInput,
                            latitude: Number.isFinite(v) ? v : 0,
                          });
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/20 bg-black px-2.5 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="birth-lon">
                        Longitude (°E)
                      </label>
                      <input
                        id="birth-lon"
                        type="number"
                        step="0.0001"
                        value={Number.isFinite(birthInput.longitude) ? birthInput.longitude : 0}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBirthInput({
                            ...birthInput,
                            longitude: Number.isFinite(v) ? v : 0,
                          });
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/20 bg-black px-2.5 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="birth-tz">
                        UTC Offset (hrs)
                      </label>
                      <input
                        id="birth-tz"
                        type="number"
                        step="0.25"
                        value={
                          Number.isFinite(birthInput.timezoneOffsetHours)
                            ? birthInput.timezoneOffsetHours
                            : 0
                        }
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBirthInput({
                            ...birthInput,
                            timezoneOffsetHours: Number.isFinite(v) ? v : 0,
                          });
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/20 bg-black px-2.5 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="node-type">
                      Rahu / Ketu Node Calculation
                    </label>
                    <select
                      id="node-type"
                      value={birthInput.nodeType ?? 'mean'}
                      onChange={(e) =>
                        setBirthInput({
                          ...birthInput,
                          nodeType: e.target.value as 'mean' | 'true',
                        })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-white/20 bg-black px-3 text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                    >
                      <option value="mean">Mean Node (AstroSage / Vedic Standard)</option>
                      <option value="true">True Node (Oscillating)</option>
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="ayanamsa-type">
                      Sidereal Ayanamsa &amp; Moon Precision
                    </label>
                    <div className="mt-1 flex flex-wrap gap-2 sm:flex-nowrap">
                      <select
                        id="ayanamsa-type"
                        value={birthInput.ayanamsaType ?? 'lahiri'}
                        onChange={(e) =>
                          setBirthInput({
                            ...birthInput,
                            ayanamsaType: e.target.value as 'lahiri' | 'kp' | 'raman',
                          })
                        }
                        className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-2.5 text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                      >
                        <option value="lahiri">True Lahiri (Chitra)</option>
                        <option value="kp">KP (Krishnamurti)</option>
                        <option value="raman">B.V. Raman</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setBirthInput({
                            ...birthInput,
                            topocentricMoon: !birthInput.topocentricMoon,
                          })
                        }
                        title="Toggle Topocentric Moon parallax correction"
                        className={`min-h-[40px] shrink-0 cursor-pointer rounded-lg border px-2.5 font-data text-[11px] transition-colors ${
                          birthInput.topocentricMoon
                            ? 'border-cyan-400/60 bg-cyan-500/20 text-[#67E8F9]'
                            : 'border-white/20 bg-black text-[#9BA3B8] hover:text-white'
                        }`}
                      >
                        {birthInput.topocentricMoon ? 'Topo Moon: On' : 'Geo Moon'}
                      </button>
                    </div>
                  </div>
                </div>
                  </div>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-lg border border-white/25 bg-black px-4 font-display text-[11px] font-semibold tracking-wider text-white uppercase transition-colors hover:border-cyan-400 hover:text-cyan-300"
                  >
                    Save Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleRunNatalReading}
                    disabled={loadingOracle}
                    className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 font-display text-[11px] font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {loadingOracle ? 'Reading Sky...' : 'AI Natal Reading'}
                  </button>
                </div>
                </div>
              </div>

              {/* Band 1 Right: Big Three Summary + Live Cosmic Life Pulse HUD */}
              <div className="min-w-0 flex flex-col gap-5 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="celestial-glass-gold rounded-xl p-4">
                    <p className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
                      ☉ Sun Sign
                    </p>
                    <p className="font-display mt-1.5 text-lg font-bold tracking-wide text-white uppercase">
                      {tradition === 'western' ? sun.tropicalSign : sun.siderealSign}
                    </p>
                    <p className="font-data mt-1 text-xs text-[#A3ACBE]">
                      {formatDegree(
                        tradition === 'western' ? sun.tropicalDegree : sun.siderealDegree,
                      )}{' '}
                      · House {tradition === 'western' ? sun.houseWestern : sun.houseVedic}
                    </p>
                    {tradition === 'vedic' && (
                      <p className="mt-1 text-[11px] text-[#C084FC]">
                        {sun.vedicSignName} · {sun.nakshatra} P{sun.nakshatraPada}
                      </p>
                    )}
                  </div>

                  <div className="celestial-glass-gold rounded-xl p-4">
                    <p className="font-data text-[10px] font-semibold tracking-wider text-[#C084FC] uppercase">
                      ☽ Moon Sign
                    </p>
                    <p className="font-display mt-1.5 text-lg font-bold tracking-wide text-white uppercase">
                      {tradition === 'western' ? moon.tropicalSign : moon.siderealSign}
                    </p>
                    <p className="font-data mt-1 text-xs text-[#A3ACBE]">
                      {formatDegree(
                        tradition === 'western' ? moon.tropicalDegree : moon.siderealDegree,
                      )}{' '}
                      · House {tradition === 'western' ? moon.houseWestern : moon.houseVedic}
                    </p>
                    {tradition === 'vedic' && (
                      <p className="mt-1 text-[11px] text-[#67E8F9]">
                        {moon.vedicSignName} · {moon.nakshatra} P{moon.nakshatraPada}
                      </p>
                    )}
                  </div>

                  <div className="celestial-glass-gold rounded-xl p-4">
                    <p className="font-data text-[10px] font-semibold tracking-wider text-[#F472B6] uppercase">
                      ↑ Ascendant (Rising)
                    </p>
                    <p className="font-display mt-1.5 text-lg font-bold tracking-wide text-white uppercase">
                      {tradition === 'western'
                        ? chart.ascendantSignWestern
                        : chart.ascendantSignVedic}
                    </p>
                    <p className="font-data mt-1 text-xs text-[#A3ACBE]">
                      {formatDegree(
                        tradition === 'western'
                          ? chart.ascendantDegreeWestern
                          : chart.ascendantDegreeVedic,
                      )}{' '}
                      · House 1
                    </p>
                    {tradition === 'vedic' && (
                      <p className="mt-1 text-[11px] text-[#67E8F9]">
                        {chart.ascendantVedicName} · {chart.ascendantNakshatra} P
                        {chart.ascendantPada}
                      </p>
                    )}
                  </div>
                </div>

                <CosmicPulseCard chart={chart} tradition={tradition} />
              </div>
            </div>

            {/* Band 2: Balanced 2-Column Telemetry Workspace */}
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              {/* Left Column: Celestial Wheel + Key Aspects + 90-Day Peaks */}
              <section className="min-w-0 space-y-5 lg:col-span-5">
              {/* Natal Wheel SVG + Interactive Bi-Wheel Transit Scrubber */}
              <div className="celestial-glass rounded-xl p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                    Celestial Wheel
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBiWheel(!showBiWheel)}
                      className={`cursor-pointer rounded border px-2 py-0.5 font-data text-[10px] uppercase transition-colors ${
                        showBiWheel
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-[#67E8F9]'
                          : 'border-white/20 text-[#9BA3B8] hover:text-white'
                      }`}
                    >
                      {showBiWheel ? 'Bi-Wheel: On' : 'Bi-Wheel: Off'}
                    </button>
                    <span className="font-data text-[11px] text-[#67E8F9]">
                      {tradition === 'western'
                        ? 'Tropical'
                        : `Lahiri ${chart.ayanamsa}°`}
                    </span>
                  </div>
                </div>

                {showBiWheel && (
                  <div className="mb-3 rounded-lg border border-white/10 bg-black/70 px-3 py-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-data text-[#9BA3B8]">
                        Transit Sky Date:{' '}
                        <strong className="text-[#67E8F9]">
                          {transitDate.toISOString().slice(0, 10)}
                        </strong>{' '}
                        ({transitOffsetDays === 0 ? 'Today' : `${transitOffsetDays > 0 ? '+' : ''}${transitOffsetDays}d`})
                      </span>
                      {transitOffsetDays !== 0 && (
                        <button
                          type="button"
                          onClick={() => setTransitOffsetDays(0)}
                          className="cursor-pointer font-data text-[10px] text-white underline"
                        >
                          Reset Today
                        </button>
                      )}
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={90}
                      value={transitOffsetDays}
                      onChange={(e) => setTransitOffsetDays(Number(e.target.value))}
                      aria-label="Scrub transit sky date offset in days"
                      className="mt-1.5 w-full accent-[#22D3EE]"
                    />
                    <p className="mt-1 text-[10px] leading-snug text-[#A3ACBE]">
                      Inner markers = your lifelong birth positions; outer cyan markers = sky planets on the selected date. Slide ahead to see where cosmic energy shifts over the next 90 days.
                    </p>
                  </div>
                )}

                <NatalWheelSvg
                  chart={chart}
                  tradition={tradition}
                  selectedPlanet={activeSelectedPlanet?.planet ?? null}
                  onSelectPlanet={setSelectedPlanet}
                  transitPlanets={transitSkyChart?.transits.map((t) => {
                    const base = chart.planets.find((p) => p.planet === t.transitPlanet);
                    const full = transitSkyChart.planets.find((p) => p.planet === t.transitPlanet);
                    return full ?? base!;
                  }) ?? null}
                  showTransits={showBiWheel}
                />

                {/* Share, PNG Card & Printable Report Bar */}
                <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = encodeChartShareUrl(safeInput, tradition);
                      navigator.clipboard?.writeText(shareUrl).catch(() => {});
                      flashSaved('Copied shareable chart URL to clipboard');
                    }}
                    className="flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-black px-2.5 text-[11px] text-[#CBD2E0] hover:border-cyan-400 hover:text-cyan-300"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Link
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadCosmicCardPng(chart, tradition);
                      flashSaved('Downloaded Cosmic Card PNG');
                    }}
                    className="flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-black px-2.5 text-[11px] text-[#CBD2E0] hover:border-purple-400 hover:text-purple-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG Card
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintableObservatoryReport(chart, tradition)}
                    className="flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-black px-2.5 text-[11px] text-[#CBD2E0] hover:border-white hover:text-white"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Print / PDF
                  </button>
                </div>

                {activeSelectedPlanet && (
                  <div className="mt-3 rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs text-white">
                    <p className="font-semibold text-[#67E8F9]">
                      Plain-English Meaning: {activeSelectedPlanet.symbol}{' '}
                      {activeSelectedPlanet.planet}
                    </p>
                    <p className="mt-1 leading-relaxed text-[#CBD2E0]">
                      {deducePlanetMeaning(activeSelectedPlanet, tradition)}
                    </p>
                  </div>
                )}
              </div>

              {/* Key Natal Aspects & Upcoming 90-Day Peaks in Left Column */}
              {proTelemetry && (
                <>
                  <div className="celestial-glass rounded-xl p-5">
                    <h3 className="font-display mb-3 text-sm font-semibold tracking-wider text-white uppercase">
                      Key Natal Aspects
                    </h3>
                    <div className="space-y-2 text-xs">
                      {chart.aspects.slice(0, 6).map((a, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-white/10 bg-black/75 px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-white">
                              {a.planetA} <span className="text-[#67E8F9]">{a.aspectName}</span>{' '}
                              {a.planetB}
                            </span>
                            <span className="font-data text-[11px] text-[#9BA3B8]">{a.orb}°</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#CBD2E0]">
                            {deduceAspectMeaning(a)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="celestial-glass rounded-xl p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                        Upcoming 90-Day Peaks
                      </h3>
                      <span className="font-data text-[10px] text-[#C084FC]">
                        Age {chart.annualProfection.age} · H{chart.annualProfection.house} ({chart.annualProfection.timeLord})
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      {chart.upcomingTransits.length > 0 ? (
                        chart.upcomingTransits.slice(0, 6).map((u, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-white/10 bg-black/75 px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-white">
                                <strong className="font-data text-[#67E8F9]">{u.peakDate}</strong> ·{' '}
                                {u.transitPlanet} {u.aspectName.toLowerCase()} {u.natalPlanet}
                              </span>
                              <span className="font-data text-[11px] text-[#9BA3B8]">{u.exactOrb}°</span>
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-[#CBD2E0]">
                              {deduceUpcomingPeakPrediction(u, tradition)}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-[#9BA3B8]">
                          No exact major hits (&le; 1.0°) in the next 90 days.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Right Column: Plain-English Deduction, Q&A & Ephemeris */}
            <section className="min-w-0 space-y-5 lg:col-span-7">
              {/* Live Plain-English Scenario Deduction */}
              <div className="celestial-glass rounded-xl p-5">
                <div className="border-b border-white/15 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                      What Your Chart Means
                    </h3>
                    <span className="font-data rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-medium text-[#67E8F9] uppercase">
                      Plain-English Deduction
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-white">
                    {deduction.headline}
                  </p>
                </div>

                {/* Big 3 Plain Stories */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {deduction.bigThree.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-lg border border-white/15 bg-black/80 p-3 text-xs"
                    >
                      <p className="font-semibold text-[#67E8F9]">{item.title}</p>
                      <p className="font-data mt-0.5 text-[10px] text-[#C084FC]">
                        {item.placement}
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#CBD2E0]">
                        {item.plainMeaning}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Current Scenario Deduction */}
                <div className="mt-4 rounded-lg border border-purple-400/35 bg-purple-500/10 p-4 text-xs">
                  <p className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
                    Deduction of Your Current Scenario
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white">
                    {deduction.currentScenario.summary}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <div className="rounded-lg border border-white/10 bg-black/85 p-2.5">
                      <span className="font-semibold text-[#67E8F9]">Career &amp; Money: </span>
                      <span className="text-[#CBD2E0]">
                        {deduction.currentScenario.careerAndMoney}
                      </span>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/85 p-2.5">
                      <span className="font-semibold text-[#C084FC]">Mind &amp; Relationships: </span>
                      <span className="text-[#CBD2E0]">
                        {deduction.currentScenario.relationshipsAndMind}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[#67E8F9]">
                    <strong>What to do next:</strong>{' '}
                    <span className="text-white">
                      {deduction.currentScenario.nextStep}
                    </span>
                  </p>
                </div>

                {/* Superpowers, Watch-outs & Dominant Houses */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-white/10 bg-black/75 p-3.5 text-xs">
                    <p className="font-semibold text-cyan-300">Natural Strengths</p>
                    <ul className="mt-2 space-y-1.5 text-[#CBD2E0]">
                      {deduction.superpowers.map((s, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-cyan-400">•</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/75 p-3.5 text-xs">
                    <p className="font-semibold text-pink-300">Friction &amp; Watch-Outs</p>
                    <ul className="mt-2 space-y-1.5 text-[#CBD2E0]">
                      {deduction.watchOuts.map((w, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-pink-400">•</span>
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-white/10 bg-black/65 px-3.5 py-2.5 text-xs text-[#A3ACBE]">
                  <strong className="text-white">Main Life Focuses: </strong>
                  {deduction.dominantAreas.join(' · ')}
                </div>
              </div>

              {/* Daily & Monthly Predictions */}
              <div className="celestial-glass rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                      Daily &amp; Monthly Predictions
                    </h3>
                    <p className="mt-1 text-xs text-[#A3ACBE]">
                      Tara Bala: <strong className="text-[#67E8F9]">{dailySnapshot.taraBala.name}</strong> · Moon in{' '}
                      <strong className="text-white">{dailySnapshot.moonTransitSign.split(' ')[0]}</strong> (H{dailySnapshot.moonHouseFromMoon} from Moon) ·{' '}
                      <span className="font-data text-[#C084FC]">{monthlySnapshot.upcomingPeaks.length} peaks / 30d</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunForecast('daily')}
                      disabled={loadingOracle}
                      className="min-h-[40px] cursor-pointer rounded-lg border border-white/25 bg-black px-3.5 font-display text-[11px] font-semibold tracking-wider text-white uppercase transition-colors hover:border-cyan-400 hover:text-cyan-300 disabled:opacity-50"
                    >
                      Daily Prediction
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunForecast('monthly')}
                      disabled={loadingOracle}
                      className="min-h-[40px] cursor-pointer rounded-lg bg-white px-3.5 font-display text-[11px] font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
                    >
                      Monthly (30d)
                    </button>
                  </div>
                </div>

                {forecastReading && (
                  <div className="mt-4 rounded-lg border border-cyan-400/35 bg-black/90 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#67E8F9]" />
                        <span className="font-data text-xs font-semibold text-[#67E8F9] uppercase">
                          {forecastReading.horizon === 'daily' ? 'Daily Forecast' : '30-Day Monthly Forecast'}
                        </span>
                        <span className="font-data rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-[#CBD2E0]">
                          {forecastReading.res.modelUsed}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveReadingToJournal(
                            forecastReading.horizon,
                            forecastReading.res,
                          )
                        }
                        className="cursor-pointer rounded-lg border border-white/25 px-2.5 py-1 text-[11px] text-white hover:border-cyan-400 hover:text-cyan-300"
                      >
                        Save to Journal
                      </button>
                    </div>
                    <MarkdownRenderer content={forecastReading.res.content} />
                  </div>
                )}
              </div>

              {/* Instant Ask Oracle Q&A */}
              <AskOraclePanel
                chart={chart}
                tradition={tradition}
                onCallOracle={callOracleApi}
                onStreamOracle={streamOracleApi}
                onSaveToJournal={handleSaveReadingToJournal}
              />

              {/* AI Natal Reading Panel (if generated) */}
              {natalReading && (
                <div className="celestial-glass-gold rounded-xl p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#67E8F9]" />
                      <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                        Oracle Natal Interpretation
                      </h3>
                      <span className="font-data rounded-md bg-white/10 px-2.5 py-0.5 text-[10px] text-[#67E8F9]">
                        {natalReading.modelUsed}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveReadingToJournal('natal', natalReading)}
                      className="min-h-[36px] cursor-pointer rounded-lg border border-white/25 px-3 text-xs font-medium text-white hover:border-cyan-400 hover:text-cyan-300"
                    >
                      Save to Journal
                    </button>
                  </div>
                  <MarkdownRenderer content={natalReading.content} />
                </div>
              )}

              {/* Experience Mode Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/70 px-4 py-2 text-xs">
                <span className="font-data text-[11px] text-[#9BA3B8]">
                  VIEW MODE:{' '}
                  <strong className="text-white">
                    {proTelemetry ? 'Full Telemetry Observatory' : 'Quick Guided Snapshot'}
                  </strong>
                </span>
                <div className="flex rounded-md border border-white/15 bg-black p-0.5 font-data text-[10px]">
                  <button
                    type="button"
                    onClick={() => setProTelemetry(false)}
                    className={`cursor-pointer rounded px-2.5 py-1 uppercase ${
                      !proTelemetry ? 'bg-white text-black font-semibold' : 'text-[#9BA3B8] hover:text-white'
                    }`}
                  >
                    Quick
                  </button>
                  <button
                    type="button"
                    onClick={() => setProTelemetry(true)}
                    className={`cursor-pointer rounded px-2.5 py-1 uppercase ${
                      proTelemetry ? 'bg-white text-black font-semibold' : 'text-[#9BA3B8] hover:text-white'
                    }`}
                  >
                    Pro Telemetry
                  </button>
                </div>
              </div>

              {/* Planetary Positions Ephemeris Table (Pro Telemetry) */}
              {proTelemetry && (
                <>
              <div className="celestial-glass rounded-xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                    Planetary Ephemeris
                  </h3>
                  <div className="flex flex-wrap items-center gap-3">
                    {tradition === 'western' && (
                      <div className="flex rounded-lg border border-white/15 bg-black p-0.5 text-[11px]">
                        {(['whole-sign', 'placidus'] as const).map((hs) => (
                          <button
                            key={hs}
                            type="button"
                            onClick={() => setWesternHouseSystem(hs)}
                            className={`cursor-pointer rounded-md px-2 py-1 capitalize ${
                              westernHouseSystem === hs
                                ? 'bg-white text-black font-semibold'
                                : 'text-[#9BA3B8] hover:text-white'
                            }`}
                          >
                            {hs === 'whole-sign' ? 'Whole Sign' : 'Placidus'}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="font-data flex gap-2 text-[11px] text-[#A3ACBE]">
                      <span>Fire {chart.elementBalance.Fire}</span>
                      <span>·</span>
                      <span>Earth {chart.elementBalance.Earth}</span>
                      <span>·</span>
                      <span>Air {chart.elementBalance.Air}</span>
                      <span>·</span>
                      <span>Water {chart.elementBalance.Water}</span>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/15 font-data text-[10px] text-[#9BA3B8] uppercase">
                        <th className="py-2 pr-3">Body</th>
                        <th className="py-2 pr-3">Sign</th>
                        <th className="py-2 pr-3">Degree</th>
                        <th className="py-2 pr-3">House</th>
                        {tradition === 'vedic' && <th className="py-2 pr-3">Nakshatra</th>}
                        <th className="py-2">Motion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {chart.planets.map((p) => {
                        const isSelected = activeSelectedPlanet?.planet === p.planet;
                        return (
                          <tr
                            key={p.planet}
                            onClick={() =>
                              setSelectedPlanet(isSelected ? null : p)
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-cyan-500/15' : 'hover:bg-white/5'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-medium text-white">
                              <span className="mr-2 text-[#67E8F9]">{p.symbol}</span>
                              {p.planet}
                            </td>
                            <td className="py-2.5 pr-3 text-[#CBD2E0]">
                              {tradition === 'western'
                                ? p.tropicalSign
                                : `${p.siderealSign} (${p.vedicSignName})`}
                            </td>
                            <td className="font-data py-2.5 pr-3 text-[#A3ACBE]">
                              {formatDegree(
                                tradition === 'western' ? p.tropicalDegree : p.siderealDegree,
                              )}
                            </td>
                            <td className="font-data py-2.5 pr-3 text-[#CBD2E0]">
                              {(() => {
                                const h =
                                  tradition === 'western'
                                    ? westernHouseSystem === 'placidus'
                                      ? p.housePlacidus
                                      : p.houseWestern
                                    : p.houseVedic;
                                const chalitShift =
                                  tradition === 'vedic' && p.houseBhavaChalit !== p.houseVedic;
                                return (
                                  <span title={HOUSE_PLAIN_NAMES[h]}>
                                    H{h}{' '}
                                    <span className="font-sans text-[10px] text-[#9BA3B8]">
                                      ({HOUSE_PLAIN_NAMES[h].split(',')[0]})
                                    </span>
                                    {chalitShift && (
                                      <span className="ml-1 inline-block rounded border border-cyan-400/35 bg-cyan-500/15 px-1 py-0.5 font-data text-[9px] text-[#67E8F9]">
                                        Chalit H{p.houseBhavaChalit}
                                      </span>
                                    )}
                                  </span>
                                );
                              })()}
                            </td>
                            {tradition === 'vedic' && (
                              <td className="py-2.5 pr-3 text-[#C084FC]">
                                {p.nakshatra} P{p.nakshatraPada}
                              </td>
                            )}
                            <td className="py-2.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {p.retrograde ? (
                                  <span className="rounded bg-pink-500/15 px-1.5 py-0.5 font-data text-[10px] text-pink-300">
                                    Rx
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-cyan-300">Direct</span>
                                )}
                                {p.dignity !== 'Neutral' && (
                                  <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200">
                                    {p.dignity}
                                  </span>
                                )}
                                {p.combust && (
                                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                                    Combust
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
                </>
              )}
            </section>
            </div>
          </div>
        )}

        {/* ==================== TAB 1B: VEDIC JYOTISH & MILAN ==================== */}
        {activeTab === 'jyotish' && (
          <VedicJyotishTab
            chart={chart}
            profiles={profiles}
            proTelemetry={proTelemetry}
            onToggleProTelemetry={setProTelemetry}
            onCallOracle={callOracleApi}
            onStreamOracle={streamOracleApi}
            onSaveToJournal={handleSaveReadingToJournal}
          />
        )}

        {/* ==================== TAB 1C: NUMEROLOGY ==================== */}
        {activeTab === 'numerology' && (
          <NumerologyTab
            chart={chart}
            onCallOracle={callOracleApi}
            onSaveToJournal={handleSaveReadingToJournal}
          />
        )}

        {/* ==================== TAB 2: TAROT SANCTUM ==================== */}
        {activeTab === 'tarot' && (
          <div className="space-y-6">
            {/* Controls Bar */}
            <div className="celestial-glass rounded-xl p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="spread-select">
                      Spread Architecture
                    </label>
                    <select
                      id="spread-select"
                      value={spreadType}
                      onChange={(e) => handleDrawSpread(e.target.value as SpreadType)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white focus:border-[#22D3EE] focus:outline-none"
                    >
                      {Object.values(SPREAD_DEFINITIONS).map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name} ({sp.positions.length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#A3ACBE]" htmlFor="tarot-question">
                      Intention or Question (optional)
                    </label>
                    <input
                      id="tarot-question"
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="e.g., What should I prioritize over the next 3 months?"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-black px-3 text-xs text-[#CBD2E0]">
                    <input
                      type="checkbox"
                      checked={allowReversals}
                      onChange={(e) => setAllowReversals(e.target.checked)}
                      className="accent-[#22D3EE]"
                    />
                    Reversals
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setFanMode(false);
                      handleDrawSpread(spreadType);
                    }}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-black px-4 font-display text-[11px] font-semibold tracking-wider text-white uppercase transition-colors hover:border-cyan-400 hover:text-cyan-300"
                  >
                    <Shuffle className="h-4 w-4" />
                    Shuffle &amp; Draw
                  </button>

                  <button
                    type="button"
                    onClick={() => setFanMode(!fanMode)}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3.5 font-display text-[11px] font-semibold tracking-wider uppercase transition-colors ${
                      fanMode
                        ? 'border-cyan-400 bg-cyan-500/20 text-[#67E8F9]'
                        : 'border-white/20 text-[#CBD2E0] hover:border-white hover:text-white'
                    }`}
                  >
                    Hand-Pick Fan
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIndices(new Set(drawnCards.map((_, i) => i)))
                    }
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-white/20 px-3.5 text-xs text-[#CBD2E0] hover:bg-white/10 hover:text-white"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal All
                  </button>

                  <button
                    type="button"
                    onClick={handleRunTarotReading}
                    disabled={loadingOracle}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-white px-5 font-display text-[11px] font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {loadingOracle ? 'Interpreting...' : 'Interpret with AI'}
                  </button>
                </div>
              </div>
            </div>

            {fanMode && (
              <TarotDeckFan
                spreadType={spreadType}
                allowReversals={allowReversals}
                onCancel={() => setFanMode(false)}
                onCompleteSpread={(cards) => {
                  setDrawnCards(cards);
                  setRevealedIndices(new Set());
                  setTarotReading(null);
                  setSynthesisReading(null);
                  setFanMode(false);
                }}
              />
            )}

            {/* Spread Cards Grid */}
            <div className="celestial-glass rounded-xl p-6">
              <div className="mb-5 text-center">
                <h2 className="font-display text-xl font-semibold tracking-wider text-white uppercase">
                  {SPREAD_DEFINITIONS[spreadType].name}
                </h2>
                <p className="text-xs text-[#9BA3B8]">
                  {SPREAD_DEFINITIONS[spreadType].subtitle} — Click any unflipped card to reveal, or click a revealed card to inspect correspondences.
                </p>
              </div>

              <div
                className={
                  spreadType === 'daily'
                    ? 'flex justify-center'
                    : spreadType === 'three-card'
                      ? 'grid grid-cols-1 justify-items-center gap-6 md:grid-cols-3'
                      : 'grid grid-cols-1 justify-items-center gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
                }
              >
                {drawnCards.map((drawn, idx) => (
                  <TarotCardView
                    key={`${drawn.card.id}-${idx}`}
                    drawn={drawn}
                    revealed={revealedIndices.has(idx)}
                    compact={spreadType === 'celtic-cross'}
                    onToggleReveal={() => {
                      const next = new Set(revealedIndices);
                      next.add(idx);
                      setRevealedIndices(next);
                    }}
                    onInspect={() => setInspectedCard(drawn)}
                  />
                ))}
              </div>
            </div>

            {/* AI Tarot Reading Output */}
            {tarotReading && (
              <div className="celestial-glass-gold rounded-xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#67E8F9]" />
                    <h3 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                      Tarot Oracle Reading
                    </h3>
                    <span className="font-data rounded-md bg-white/10 px-2.5 py-0.5 text-[10px] text-[#67E8F9]">
                      {tarotReading.modelUsed}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveReadingToJournal('tarot', tarotReading)}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-white/25 px-3.5 text-xs font-medium text-white hover:border-cyan-400 hover:text-cyan-300"
                    >
                      Save to Journal
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('synthesis')}
                      className="min-h-[38px] cursor-pointer rounded-lg bg-white px-3.5 font-display text-[11px] font-bold tracking-wider text-black uppercase hover:bg-cyan-300"
                    >
                      Link with Birth Chart →
                    </button>
                  </div>
                </div>
                <MarkdownRenderer content={tarotReading.content} />
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: ASTRO-TAROT SYNTHESIS ==================== */}
        {activeTab === 'synthesis' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Context Column */}
            <section className="min-w-0 space-y-5 lg:col-span-5">
              <div className="celestial-glass rounded-xl p-5">
                <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                  Synthesis Context
                </h2>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  Bridges your live {tradition === 'western' ? 'Western' : 'Vedic'} natal chart, active sky transits, and drawn Tarot archetypes.
                </p>

                <div className="mt-4 rounded-lg border border-white/15 bg-black/85 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#67E8F9]">{birthInput.name}</span>
                    <span className="font-data text-[11px] text-[#9BA3B8]">
                      {birthInput.date} · {birthInput.city}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#CBD2E0]">
                    ☉ {tradition === 'western' ? sun.tropicalSign : sun.siderealSign} · ☽{' '}
                    {tradition === 'western' ? moon.tropicalSign : moon.siderealSign} · ↑{' '}
                    {tradition === 'western'
                      ? chart.ascendantSignWestern
                      : chart.ascendantSignVedic}
                  </p>
                </div>

                {/* Active Spread Summary */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#C7CDD8]">
                      Active Spread ({SPREAD_DEFINITIONS[spreadType].name})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = drawTarotSpread('three-card', allowReversals);
                        setSpreadType('three-card');
                        setDrawnCards(next);
                        setRevealedIndices(new Set([0, 1, 2]));
                      }}
                      className="flex cursor-pointer items-center gap-1 text-xs text-[#67E8F9] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Quick 3-Card Redraw
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {drawnCards.map((d, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-black/75 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-white">{d.card.name}</span>
                          <span className="ml-2 text-[11px] text-[#9BA3B8]">
                            ({d.positionName})
                          </span>
                        </div>
                        <span className="font-data text-[11px] text-[#C084FC]">
                          {d.card.astrology} {d.reversed ? '· Rx' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Resonances */}
                <div className="mt-4 rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-3.5">
                  <p className="font-data text-xs font-semibold text-[#67E8F9] uppercase">
                    Detected Astro-Tarot Resonances ({liveResonances.length})
                  </p>
                  {liveResonances.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-xs text-[#CBD2E0]">
                      {liveResonances.map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#22D3EE]">•</span>
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-[#9BA3B8]">
                      No direct sign/planet matches in this draw—the AI will interpret elemental &amp; house polarity instead.
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Optional synthesis focus (e.g., career move, 2027 goals)..."
                    className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                  />
                  <IridescentSplitCta
                    label={loadingOracle ? 'Weaving...' : 'Generate Synthesis'}
                    hoverLabel="Run Astro-Tarot"
                    disabled={loadingOracle}
                    onClick={handleRunSynthesis}
                    className="w-full justify-between"
                  />
                </div>
              </div>
            </section>

            {/* Right Synthesis Reading + Interactive Follow-up Chat */}
            <section className="min-w-0 space-y-5 lg:col-span-7">
              <div className="celestial-glass-gold rounded-xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                      Unified Observatory Reading
                    </h2>
                    {synthesisReading && (
                      <span className="font-data text-[11px] text-[#67E8F9]">
                        Powered by {synthesisReading.modelUsed}
                      </span>
                    )}
                  </div>
                  {synthesisReading && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveReadingToJournal('synthesis', synthesisReading)
                      }
                      className="min-h-[38px] cursor-pointer rounded-lg border border-white/25 px-3.5 text-xs font-medium text-white hover:border-cyan-400 hover:text-cyan-300"
                    >
                      Save to Journal
                    </button>
                  )}
                </div>

                {synthesisReading ? (
                  <MarkdownRenderer content={synthesisReading.content} />
                ) : (
                  <div className="py-12 text-center">
                    <AstroidEmblem className="mx-auto h-10 w-10 text-[#67E8F9]/75" />
                    <p className="mt-3 text-sm text-[#CBD2E0]">
                      Click <strong>Generate Synthesis</strong> to weave your natal chart, live transits, and Tarot spread into one coherent reading.
                    </p>
                  </div>
                )}
              </div>

              {/* Follow-up Oracle Dialogue */}
              <div className="celestial-glass rounded-xl p-5">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#67E8F9]" />
                  <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                    Ask the Oracle Follow-Up Questions
                  </h3>
                </div>

                {chatHistory.length > 0 && (
                  <div className="mb-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                    {chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`rounded-lg p-3.5 text-xs ${
                          msg.role === 'user'
                            ? 'ml-8 border border-cyan-400/35 bg-cyan-500/10 text-white'
                            : 'mr-4 border border-white/15 bg-black/85'
                        }`}
                      >
                        <p className="mb-1 font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
                          {msg.role === 'user' ? birthInput.name : 'Astrum Oracle'}
                        </p>
                        {msg.role === 'assistant' ? (
                          <MarkdownRenderer content={msg.content} />
                        ) : (
                          <p className="text-sm">{msg.content}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatPrompt}
                    onChange={(e) => setChatPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendChat();
                    }}
                    placeholder="Ask about a specific card, natal aspect, transit, or timing..."
                    className="min-h-[44px] flex-1 rounded-lg border border-white/20 bg-black px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    disabled={loadingChat || !chatPrompt.trim()}
                    className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-white px-4 font-display text-[11px] font-bold tracking-wider text-black uppercase hover:bg-cyan-300 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {loadingChat ? '...' : 'Ask'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB 4: READING JOURNAL ==================== */}
        {activeTab === 'journal' && (
          <div className="space-y-5">
            <div className="celestial-glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-5">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                  Celestial Reading Journal
                </h2>
                <p className="text-xs text-[#9BA3B8]">
                  Stored locally in your browser with personal reflection notes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'daily', 'monthly', 'natal', 'milan', 'numerology', 'tarot', 'synthesis', 'chat'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setJournalFilter(f)}
                    className={`min-h-[38px] cursor-pointer rounded-lg px-3 text-xs font-medium capitalize ${
                      journalFilter === f
                        ? 'bg-white text-black font-semibold'
                        : 'border border-white/20 text-[#CBD2E0] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
                {journal.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportJournal}
                    className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 px-3 text-xs font-medium text-[#67E8F9] hover:border-cyan-400 hover:bg-cyan-500/10"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                )}
              </div>
            </div>

            {filteredJournal.length === 0 ? (
              <div className="celestial-glass rounded-xl p-12 text-center">
                <BookOpen className="mx-auto h-8 w-8 text-[#67E8F9]/60" />
                <p className="mt-3 text-sm text-[#CBD2E0]">
                  No saved readings yet. Generate a Natal, Tarot, or Synthesis reading and click <strong>Save to Journal</strong>.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {filteredJournal.map((entry) => (
                  <article key={entry.id} className="celestial-glass rounded-xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/15 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-data rounded-md border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#67E8F9] uppercase">
                            {entry.mode} · {entry.tradition}
                          </span>
                          <span className="font-data text-[11px] text-[#9BA3B8]">
                            {new Date(entry.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <h3 className="font-display mt-1.5 text-base font-semibold tracking-wider text-white uppercase">
                          {entry.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = journal.filter((j) => j.id !== entry.id);
                          setJournal(next);
                          saveJournal(next);
                        }}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#9BA3B8] hover:bg-rose-500/15 hover:text-rose-300"
                        aria-label="Delete journal entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {entry.cards && entry.cards.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {entry.cards.map((c, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-white/15 bg-black/80 px-2.5 py-1 text-[11px] text-[#CBD2E0]"
                          >
                            {c.positionName}: <strong className="text-white">{c.name}</strong>
                            {c.reversed ? ' (Rx)' : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-4">
                      <MarkdownRenderer content={entry.reading} />
                    </div>

                    <div className="mt-4 border-t border-white/15 pt-3">
                      <label className="block text-[11px] font-medium text-[#A3ACBE]">
                        Personal Reflection Notes
                      </label>
                      <textarea
                        rows={2}
                        value={entry.notes ?? ''}
                        onChange={(e) => {
                          const next = journal.map((j) =>
                            j.id === entry.id ? { ...j, notes: e.target.value } : j,
                          );
                          setJournal(next);
                          saveJournal(next);
                        }}
                        placeholder="Record synchronicities, outcomes, or thoughts..."
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-black p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Iridescent.AI-Inspired Spec Footer */}
      <footer className="relative z-10 mt-14 border-t border-white/15 bg-black/65">
        <div className="overflow-hidden border-b border-white/10 py-3">
          <div className="marquee-track font-display text-lg font-bold tracking-[0.22em] text-white/25 uppercase sm:text-2xl">
            <span className="px-8">DIVINATION EVOLVED · COSMIC SYNTHESIS EVOLVED ·</span>
            <span aria-hidden="true" className="px-8">DIVINATION EVOLVED · COSMIC SYNTHESIS EVOLVED ·</span>
          </div>
        </div>
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-end gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6">
          <p className="font-data max-w-md text-xs leading-relaxed text-[#A3ACBE]">
            Astrum Oracle pairs JPL/VSOP87 ephemeris precision with Parashari &amp; Tajika Jyotish timing and a 78-card Tarot archetype layer, distilled into plain-English daily decisions.
          </p>
          <div className="flex flex-col items-start sm:items-end">
            <span className="font-display text-xs tracking-[0.24em] text-[#67E8F9] uppercase">
              OBSERVATORY
            </span>
            <span className="font-display iridescent-text-gradient text-2xl font-extrabold tracking-[0.12em] uppercase sm:text-3xl">
              ONLINE · LIVE
            </span>
            <span className="font-data mt-1 text-[11px] text-[#9BA3B8]">
              {birthInput.city} · {birthInput.latitude.toFixed(2)}°N, {birthInput.longitude.toFixed(2)}°E
            </span>
          </div>
        </div>
      </footer>

      {/* Card Detail Inspection Modal */}
      {inspectedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="celestial-glass-gold max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl p-5 sm:p-6">
            <div className="flex items-start justify-between border-b border-white/15 pb-3">
              <div>
                <p className="font-data text-[10px] font-medium text-[#67E8F9] uppercase">
                  {inspectedCard.positionName} · {inspectedCard.card.arcana} Arcana
                </p>
                <h3 className="font-display mt-1 text-lg font-semibold tracking-wider text-white uppercase">
                  {inspectedCard.card.name}{' '}
                  <span className="font-sans text-xs font-normal text-[#A3ACBE]">
                    ({inspectedCard.reversed ? 'Reversed' : 'Upright'})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#A3ACBE] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#CBD2E0]">
              <p className="font-data text-xs text-[#67E8F9]">
                Astrological Correspondence: {inspectedCard.card.astrology} ({inspectedCard.card.element})
              </p>
              <p>
                {inspectedCard.reversed
                  ? inspectedCard.card.meaningReversed
                  : inspectedCard.card.meaningUpright}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(inspectedCard.reversed
                  ? inspectedCard.card.keywordsReversed
                  : inspectedCard.card.keywordsUpright
                ).map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md border border-white/20 bg-black px-2.5 py-0.5 text-xs text-white"
                  >
                    {kw}
                  </span>
                ))}
              </div>
              <p className="rounded-lg border border-purple-400/30 bg-purple-500/10 p-3 text-xs text-[#C084FC]">
                {inspectedCard.card.synthesisPromptHint}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* AI Settings Modal */}
      <AiSettingsModal
        open={settingsOpen}
        config={aiConfig}
        onSave={(next) => {
          setAiConfig(next);
          saveAiConfig(next);
          flashSaved('Updated AI Engine settings');
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
