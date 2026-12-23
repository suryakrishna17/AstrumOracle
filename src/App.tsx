import { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Eye,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Stars,
  SunMoon,
  Trash2,
  X,
} from 'lucide-react';
import { calculateNatalChart, formatDegree } from '../shared/astrologyEngine';
import {
  HOUSE_PLAIN_NAMES,
  deduceChartScenario,
  deducePlanetMeaning,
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
import { LocationSearchField } from './components/LocationSearchField';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { NatalWheelSvg } from './components/NatalWheelSvg';
import { TarotCardView } from './components/TarotCardView';
import { VedicJyotishTab } from './components/VedicJyotishTab';
import {
  loadAiConfig,
  loadJournal,
  loadProfiles,
  saveAiConfig,
  saveJournal,
  saveProfiles,
} from './utils/storage';

type TabId = 'observatory' | 'jyotish' | 'tarot' | 'synthesis' | 'journal';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('observatory');
  const [tradition, setTradition] = useState<AstrologyTradition>('western');

  // Profiles & Natal Chart
  const [profiles, setProfiles] = useState<BirthInput[]>(() => loadProfiles());
  const [birthInput, setBirthInput] = useState<BirthInput>(() => loadProfiles()[0]);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetPosition | null>(null);
  const [westernHouseSystem, setWesternHouseSystem] = useState<'whole-sign' | 'placidus'>('whole-sign');

  const chart = useMemo(() => {
    const safeInput: BirthInput = {
      ...birthInput,
      date: /^\d{4}-\d{2}-\d{2}$/.test(birthInput.date)
        ? birthInput.date
        : '2000-01-01',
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
    };
    return calculateNatalChart(safeInput);
  }, [birthInput]);
  const deduction = useMemo(
    () => deduceChartScenario(chart, tradition),
    [chart, tradition],
  );

  // Tarot State
  const [spreadType, setSpreadType] = useState<SpreadType>('three-card');
  const [allowReversals, setAllowReversals] = useState(true);
  const [question, setQuestion] = useState('');
  const [drawnCards, setDrawnCards] = useState<DrawnTarotCard[]>(() =>
    drawTarotSpread('three-card', true),
  );
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(() => new Set([0, 1, 2]));
  const [inspectedCard, setInspectedCard] = useState<DrawnTarotCard | null>(null);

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
  const [journalFilter, setJournalFilter] = useState<'all' | 'natal' | 'daily' | 'monthly' | 'milan' | 'tarot' | 'synthesis'>('all');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const liveResonances = useMemo(
    () => findAstroTarotResonances(chart, drawnCards, tradition),
    [chart, drawnCards, tradition],
  );

  const sun = chart.planets.find((p) => p.planet === 'Sun')!;
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;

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

  async function handleRunNatalReading() {
    setLoadingOracle(true);
    try {
      const response = await callOracleApi({
        mode: 'natal',
        tradition,
        chart,
      });
      setNatalReading(response);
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
      const response = await callOracleApi({
        mode: horizon,
        tradition,
        chart,
        forecastContext,
      });
      setForecastReading({ horizon, res: response });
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
      const response = await callOracleApi({
        mode: 'tarot',
        tradition,
        spreadType,
        cards: drawnCards,
        question,
      });
      setTarotReading(response);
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
      const response = await callOracleApi({
        mode: 'synthesis',
        tradition,
        chart,
        spreadType,
        cards: drawnCards,
        question,
      });
      setSynthesisReading(response);
    } catch (err) {
      setOracleError(err instanceof Error ? err.message : 'Synthesis reading failed.');
    } finally {
      setLoadingOracle(false);
    }
  }

  async function handleSendChat() {
    const trimmed = chatPrompt.trim();
    if (!trimmed || loadingChat) return;
    const nextHistory = [...chatHistory, { role: 'user' as const, content: trimmed }];
    setChatHistory(nextHistory);
    setChatPrompt('');
    setLoadingChat(true);

    try {
      const historyWithSynthesis = synthesisReading
        ? [{ role: 'assistant' as const, content: synthesisReading.content }, ...nextHistory.slice(0, -1)]
        : nextHistory.slice(0, -1);

      const res = await callOracleApi({
        mode: 'chat',
        tradition,
        chart,
        spreadType,
        cards: drawnCards,
        question: trimmed,
        history: historyWithSynthesis,
      });
      setChatHistory([...nextHistory, { role: 'assistant', content: res.content }]);
    } catch (err) {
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
    mode: 'natal' | 'tarot' | 'synthesis' | 'milan' | 'daily' | 'monthly',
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
    <div className="starfield-bg min-h-screen pb-16">
      {/* Floating Top Navigation */}
      <header className="sticky top-3 z-40 mx-auto max-w-7xl px-4">
        <div className="celestial-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E5C158]">
              <Stars className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-editorial text-xl font-semibold tracking-wide text-[#F4F1EA]">
                Astrum Oracle
              </h1>
              <p className="text-[11px] text-[#8E96AA]">
                Ephemeris · Tarot · AI Synthesis
              </p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Main workspace tabs">
            {(
              [
                { id: 'observatory', label: 'Natal Chart', icon: Compass },
                { id: 'jyotish', label: 'Vedic Jyotish', icon: SunMoon },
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
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus:outline-none ${
                    active
                      ? 'bg-[#D4AF37] text-[#070A12] font-semibold'
                      : 'text-[#CFC9BC] hover:bg-white/5 hover:text-[#F4F1EA]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tradition Toggle + AI Settings */}
          <div className="flex items-center gap-2">
            <div
              className="flex rounded-xl border border-white/10 bg-[#070A12]/70 p-0.5"
              role="group"
              aria-label="Astrology tradition"
            >
              {(['western', 'vedic'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTradition(mode)}
                  className={`min-h-[36px] cursor-pointer rounded-lg px-3 text-xs font-medium capitalize transition-colors ${
                    tradition === mode
                      ? 'bg-[#1D2744] text-[#E5C158] border border-[#D4AF37]/30'
                      : 'text-[#8E96AA] hover:text-[#F4F1EA]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-[#E5C158] transition-colors hover:border-[#D4AF37]/50 hover:bg-[#D4AF37]/10"
              aria-label="Configure AI Oracle Engine"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">AI Engine</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notice */}
      {savedNotice && (
        <div className="fixed right-6 bottom-6 z-50 rounded-xl border border-[#D4AF37]/50 bg-[#111728]/95 px-4 py-2.5 text-xs font-medium text-[#E5C158] shadow-xl">
          {savedNotice}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto mt-6 max-w-7xl px-4">
        {oracleError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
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
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Birth Form + Wheel */}
            <section className="space-y-6 lg:col-span-5">
              <div className="celestial-glass rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                    Birth Coordinates
                  </h2>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Saved birth profiles"
                      value={birthInput.id ?? ''}
                      onChange={(e) => {
                        const found = profiles.find((p) => p.id === e.target.value);
                        if (found) setBirthInput(found);
                      }}
                      className="min-h-[36px] rounded-lg border border-white/15 bg-[#090E1B] px-2.5 text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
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
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#CFC9BC] hover:border-[#D4AF37]/50 hover:text-[#E5C158]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDeleteProfile}
                        title="Delete selected profile"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#CFC9BC] hover:border-rose-400/50 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="profile-name">
                      Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={birthInput.name}
                      onChange={(e) => setBirthInput({ ...birthInput, name: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="birth-date">
                      Birth Date
                    </label>
                    <input
                      id="birth-date"
                      type="date"
                      value={birthInput.date}
                      onChange={(e) => setBirthInput({ ...birthInput, date: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="birth-time">
                      Birth Time (24h)
                    </label>
                    <input
                      id="birth-time"
                      type="time"
                      value={birthInput.time}
                      onChange={(e) => setBirthInput({ ...birthInput, time: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-[#A8B0C2]">
                      Birth Place (Any city, town, or village worldwide)
                    </label>
                    <LocationSearchField
                      value={birthInput.city}
                      date={birthInput.date}
                      time={birthInput.time}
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
                  <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="birth-lat">
                        Latitude (°N)
                      </label>
                      <input
                        id="birth-lat"
                        type="number"
                        step="0.0001"
                        value={birthInput.latitude}
                        onChange={(e) =>
                          setBirthInput({
                            ...birthInput,
                            latitude: Number(e.target.value),
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-2.5 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="birth-lon">
                        Longitude (°E)
                      </label>
                      <input
                        id="birth-lon"
                        type="number"
                        step="0.0001"
                        value={birthInput.longitude}
                        onChange={(e) =>
                          setBirthInput({
                            ...birthInput,
                            longitude: Number(e.target.value),
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-2.5 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="birth-tz">
                        UTC Offset (hrs)
                      </label>
                      <input
                        id="birth-tz"
                        type="number"
                        step="0.25"
                        value={birthInput.timezoneOffsetHours}
                        onChange={(e) =>
                          setBirthInput({
                            ...birthInput,
                            timezoneOffsetHours: Number(e.target.value),
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-2.5 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="node-type">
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
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="mean">Mean Node (AstroSage / Vedic Standard)</option>
                      <option value="true">True Node (Oscillating)</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 text-xs font-semibold text-[#E5C158] transition-colors hover:bg-[#D4AF37]/20"
                  >
                    Save Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleRunNatalReading}
                    disabled={loadingOracle}
                    className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#070A12] transition-colors hover:bg-[#E5C158] disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {loadingOracle ? 'Reading Sky...' : 'AI Natal Reading'}
                  </button>
                </div>
              </div>

              {/* Natal Wheel SVG */}
              <div className="celestial-glass rounded-2xl p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                    Celestial Wheel
                  </h3>
                  <span className="font-data text-[11px] text-[#8E96AA]">
                    {tradition === 'western'
                      ? 'Tropical · Whole Sign'
                      : `Lahiri Ayanamsa ${chart.ayanamsa}°`}
                  </span>
                </div>
                <NatalWheelSvg
                  chart={chart}
                  tradition={tradition}
                  selectedPlanet={selectedPlanet?.planet ?? null}
                  onSelectPlanet={setSelectedPlanet}
                />
                {selectedPlanet && (
                  <div className="mt-3 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3 text-xs text-[#F4F1EA]">
                    <p className="font-semibold text-[#E5C158]">
                      Plain-English Meaning: {selectedPlanet.symbol} {selectedPlanet.planet}
                    </p>
                    <p className="mt-1 leading-relaxed text-[#CFC9BC]">
                      {deducePlanetMeaning(selectedPlanet, tradition)}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Right Column: Big Three, Ephemeris, Transits, AI Reading */}
            <section className="space-y-6 lg:col-span-7">
              {/* Big Three Summary */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="celestial-glass-gold rounded-2xl p-4">
                  <p className="text-[11px] font-medium tracking-wider text-[#D4AF37] uppercase">
                    ☉ Sun Sign
                  </p>
                  <p className="font-editorial mt-1 text-2xl font-semibold text-[#F4F1EA]">
                    {tradition === 'western' ? sun.tropicalSign : sun.siderealSign}
                  </p>
                  <p className="font-data mt-1 text-xs text-[#A8B0C2]">
                    {formatDegree(
                      tradition === 'western' ? sun.tropicalDegree : sun.siderealDegree,
                    )}{' '}
                    · House {tradition === 'western' ? sun.houseWestern : sun.houseVedic}
                  </p>
                  {tradition === 'vedic' && (
                    <p className="mt-1 text-[11px] text-[#A5C4FF]">
                      {sun.vedicSignName} · {sun.nakshatra} P{sun.nakshatraPada}
                    </p>
                  )}
                </div>

                <div className="celestial-glass-gold rounded-2xl p-4">
                  <p className="text-[11px] font-medium tracking-wider text-[#D4AF37] uppercase">
                    ☽ Moon Sign
                  </p>
                  <p className="font-editorial mt-1 text-2xl font-semibold text-[#F4F1EA]">
                    {tradition === 'western' ? moon.tropicalSign : moon.siderealSign}
                  </p>
                  <p className="font-data mt-1 text-xs text-[#A8B0C2]">
                    {formatDegree(
                      tradition === 'western' ? moon.tropicalDegree : moon.siderealDegree,
                    )}{' '}
                    · House {tradition === 'western' ? moon.houseWestern : moon.houseVedic}
                  </p>
                  {tradition === 'vedic' && (
                    <p className="mt-1 text-[11px] text-[#A5C4FF]">
                      {moon.vedicSignName} · {moon.nakshatra} P{moon.nakshatraPada}
                    </p>
                  )}
                </div>

                <div className="celestial-glass-gold rounded-2xl p-4">
                  <p className="text-[11px] font-medium tracking-wider text-[#D4AF37] uppercase">
                    ↑ Ascendant (Rising)
                  </p>
                  <p className="font-editorial mt-1 text-2xl font-semibold text-[#F4F1EA]">
                    {tradition === 'western'
                      ? chart.ascendantSignWestern
                      : chart.ascendantSignVedic}
                  </p>
                  <p className="font-data mt-1 text-xs text-[#A8B0C2]">
                    {formatDegree(
                      tradition === 'western'
                        ? chart.ascendantDegreeWestern
                        : chart.ascendantDegreeVedic,
                    )}{' '}
                    · House 1
                  </p>
                  {tradition === 'vedic' && (
                    <p className="mt-1 text-[11px] text-[#A5C4FF]">
                      {chart.ascendantVedicName} · {chart.ascendantNakshatra} P
                      {chart.ascendantPada}
                    </p>
                  )}
                </div>
              </div>

              {/* Live Plain-English Scenario Deduction */}
              <div className="celestial-glass rounded-2xl p-5">
                <div className="border-b border-white/10 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-2xl font-semibold text-[#E5C158]">
                      What Your Chart Means (Plain-English Deduction)
                    </h3>
                    <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#E5C158] uppercase">
                      No Astrology Jargon Needed
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F4F1EA]">
                    {deduction.headline}
                  </p>
                </div>

                {/* Big 3 Plain Stories */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {deduction.bigThree.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border border-white/10 bg-[#080C17]/80 p-3 text-xs"
                    >
                      <p className="font-semibold text-[#E5C158]">{item.title}</p>
                      <p className="font-data mt-0.5 text-[10px] text-[#A5C4FF]">
                        {item.placement}
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#CFC9BC]">
                        {item.plainMeaning}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Current Scenario Deduction */}
                <div className="mt-4 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/5 p-4 text-xs">
                  <p className="text-[11px] font-semibold tracking-wider text-[#E5C158] uppercase">
                    Deduction of Your Current Scenario
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F4F1EA]">
                    {deduction.currentScenario.summary}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <div className="rounded-lg bg-[#080C17]/75 p-2.5">
                      <span className="font-semibold text-[#E5C158]">Career &amp; Money: </span>
                      <span className="text-[#CFC9BC]">
                        {deduction.currentScenario.careerAndMoney}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#080C17]/75 p-2.5">
                      <span className="font-semibold text-[#A5C4FF]">Mind &amp; Relationships: </span>
                      <span className="text-[#CFC9BC]">
                        {deduction.currentScenario.relationshipsAndMind}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[#E5C158]">
                    <strong>What to do next:</strong>{' '}
                    <span className="text-[#F4F1EA]">
                      {deduction.currentScenario.nextStep}
                    </span>
                  </p>
                </div>

                {/* Superpowers, Watch-outs & Dominant Houses */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-white/[0.03] p-3.5 text-xs">
                    <p className="font-semibold text-emerald-300">Natural Strengths</p>
                    <ul className="mt-2 space-y-1.5 text-[#CFC9BC]">
                      {deduction.superpowers.map((s, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-emerald-400">•</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3.5 text-xs">
                    <p className="font-semibold text-amber-300">Friction &amp; Watch-Outs</p>
                    <ul className="mt-2 space-y-1.5 text-[#CFC9BC]">
                      {deduction.watchOuts.map((w, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-amber-400">•</span>
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-white/[0.02] px-3.5 py-2.5 text-xs text-[#A8B0C2]">
                  <strong className="text-[#F4F1EA]">Main Life Focuses: </strong>
                  {deduction.dominantAreas.join(' · ')}
                </div>
              </div>

              {/* Daily & Monthly Predictions */}
              <div className="celestial-glass rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                      Daily &amp; Monthly Predictions
                    </h3>
                    <p className="mt-0.5 text-xs text-[#A8B0C2]">
                      Tara Bala: <strong className="text-[#E5C158]">{dailySnapshot.taraBala.name}</strong> · Moon in{' '}
                      <strong className="text-[#F4F1EA]">{dailySnapshot.moonTransitSign.split(' ')[0]}</strong> (H{dailySnapshot.moonHouseFromMoon} from Moon) ·{' '}
                      <span className="font-data text-[#A5C4FF]">{monthlySnapshot.upcomingPeaks.length} peaks / 30d</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunForecast('daily')}
                      disabled={loadingOracle}
                      className="min-h-[40px] cursor-pointer rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 text-xs font-semibold text-[#E5C158] transition-colors hover:bg-[#D4AF37]/20 disabled:opacity-50"
                    >
                      Daily Prediction
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunForecast('monthly')}
                      disabled={loadingOracle}
                      className="min-h-[40px] cursor-pointer rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#070A12] transition-colors hover:bg-[#E5C158] disabled:opacity-50"
                    >
                      Monthly Prediction (30d)
                    </button>
                  </div>
                </div>

                {forecastReading && (
                  <div className="mt-4 rounded-xl border border-[#D4AF37]/30 bg-[#080C17]/85 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#E5C158]" />
                        <span className="text-xs font-semibold text-[#E5C158] uppercase">
                          {forecastReading.horizon === 'daily' ? 'Daily Forecast' : '30-Day Monthly Forecast'}
                        </span>
                        <span className="font-data rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#CFC9BC]">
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
                        className="cursor-pointer rounded-lg border border-[#D4AF37]/40 px-2.5 py-1 text-[11px] text-[#E5C158] hover:bg-[#D4AF37]/15"
                      >
                        Save to Journal
                      </button>
                    </div>
                    <MarkdownRenderer content={forecastReading.res.content} />
                  </div>
                )}
              </div>

              {/* AI Natal Reading Panel (if generated) */}
              {natalReading && (
                <div className="celestial-glass-gold rounded-2xl p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#E5C158]" />
                      <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                        Oracle Natal Interpretation
                      </h3>
                      <span className="font-data rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] text-[#E5C158]">
                        {natalReading.modelUsed}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveReadingToJournal('natal', natalReading)}
                      className="min-h-[36px] cursor-pointer rounded-lg border border-[#D4AF37]/40 px-3 text-xs font-medium text-[#E5C158] hover:bg-[#D4AF37]/15"
                    >
                      Save to Journal
                    </button>
                  </div>
                  <MarkdownRenderer content={natalReading.content} />
                </div>
              )}

              {/* Planetary Positions Ephemeris Table */}
              <div className="celestial-glass rounded-2xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                    Planetary Ephemeris
                  </h3>
                  <div className="flex flex-wrap items-center gap-3">
                    {tradition === 'western' && (
                      <div className="flex rounded-lg border border-white/10 bg-[#070A12]/70 p-0.5 text-[11px]">
                        {(['whole-sign', 'placidus'] as const).map((hs) => (
                          <button
                            key={hs}
                            type="button"
                            onClick={() => setWesternHouseSystem(hs)}
                            className={`cursor-pointer rounded-md px-2 py-1 capitalize ${
                              westernHouseSystem === hs
                                ? 'bg-[#1D2744] text-[#E5C158]'
                                : 'text-[#8E96AA] hover:text-[#F4F1EA]'
                            }`}
                          >
                            {hs === 'whole-sign' ? 'Whole Sign' : 'Placidus'}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 text-[11px] text-[#A8B0C2]">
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
                      <tr className="border-b border-white/10 text-[11px] text-[#8E96AA] uppercase">
                        <th className="py-2 pr-3">Body</th>
                        <th className="py-2 pr-3">Sign</th>
                        <th className="py-2 pr-3">Degree</th>
                        <th className="py-2 pr-3">House</th>
                        {tradition === 'vedic' && <th className="py-2 pr-3">Nakshatra</th>}
                        <th className="py-2">Motion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {chart.planets.map((p) => {
                        const isSelected = selectedPlanet?.planet === p.planet;
                        return (
                          <tr
                            key={p.planet}
                            onClick={() =>
                              setSelectedPlanet(isSelected ? null : p)
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-[#D4AF37]/12' : 'hover:bg-white/5'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-medium text-[#F4F1EA]">
                              <span className="mr-2 text-[#E5C158]">{p.symbol}</span>
                              {p.planet}
                            </td>
                            <td className="py-2.5 pr-3 text-[#CFC9BC]">
                              {tradition === 'western'
                                ? p.tropicalSign
                                : `${p.siderealSign} (${p.vedicSignName})`}
                            </td>
                            <td className="font-data py-2.5 pr-3 text-[#A8B0C2]">
                              {formatDegree(
                                tradition === 'western' ? p.tropicalDegree : p.siderealDegree,
                              )}
                            </td>
                            <td className="font-data py-2.5 pr-3 text-[#CFC9BC]">
                              {(() => {
                                const h =
                                  tradition === 'western'
                                    ? westernHouseSystem === 'placidus'
                                      ? p.housePlacidus
                                      : p.houseWestern
                                    : p.houseVedic;
                                return (
                                  <span title={HOUSE_PLAIN_NAMES[h]}>
                                    H{h}{' '}
                                    <span className="font-sans text-[10px] text-[#8E96AA]">
                                      ({HOUSE_PLAIN_NAMES[h].split(',')[0]})
                                    </span>
                                  </span>
                                );
                              })()}
                            </td>
                            {tradition === 'vedic' && (
                              <td className="py-2.5 pr-3 text-[#A5C4FF]">
                                {p.nakshatra} P{p.nakshatraPada}
                              </td>
                            )}
                            <td className="py-2.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {p.retrograde ? (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-data text-[10px] text-rose-300">
                                    Rx
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-emerald-400/80">Direct</span>
                                )}
                                {p.dignity !== 'Neutral' && (
                                  <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] text-[#E5C158]">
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

              {/* Natal Aspects & Active Transits */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="celestial-glass rounded-2xl p-5">
                  <h3 className="font-editorial mb-3 text-lg font-semibold text-[#F4F1EA]">
                    Key Natal Aspects
                  </h3>
                  <div className="space-y-2 text-xs">
                    {chart.aspects.slice(0, 6).map((a, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2"
                      >
                        <span className="text-[#F4F1EA]">
                          {a.planetA} <span className="text-[#E5C158]">{a.aspectName}</span>{' '}
                          {a.planetB}
                        </span>
                        <span className="font-data text-[11px] text-[#8E96AA]">{a.orb}°</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="celestial-glass rounded-2xl p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-editorial text-lg font-semibold text-[#F4F1EA]">
                      Upcoming 90-Day Exact Peaks
                    </h3>
                    <span className="font-data text-[10px] text-[#E5C158]">
                      Age {chart.annualProfection.age} · H{chart.annualProfection.house} ({chart.annualProfection.timeLord})
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {chart.upcomingTransits.length > 0 ? (
                      chart.upcomingTransits.slice(0, 6).map((u, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2"
                        >
                          <span className="text-[#CFC9BC]">
                            <strong className="font-data text-[#E5C158]">{u.peakDate}</strong> ·{' '}
                            {u.transitPlanet} {u.aspectName.toLowerCase()} {u.natalPlanet}
                          </span>
                          <span className="font-data text-[11px] text-[#8E96AA]">{u.exactOrb}°</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[#8E96AA]">
                        No exact major hits (&le; 1.0°) in the next 90 days.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB 1B: VEDIC JYOTISH & MILAN ==================== */}
        {activeTab === 'jyotish' && (
          <VedicJyotishTab
            chart={chart}
            profiles={profiles}
            onCallOracle={callOracleApi}
            onSaveToJournal={handleSaveReadingToJournal}
          />
        )}

        {/* ==================== TAB 2: TAROT SANCTUM ==================== */}
        {activeTab === 'tarot' && (
          <div className="space-y-6">
            {/* Controls Bar */}
            <div className="celestial-glass rounded-2xl p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="spread-select">
                      Spread Architecture
                    </label>
                    <select
                      id="spread-select"
                      value={spreadType}
                      onChange={(e) => handleDrawSpread(e.target.value as SpreadType)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                    >
                      {Object.values(SPREAD_DEFINITIONS).map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name} ({sp.positions.length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#A8B0C2]" htmlFor="tarot-question">
                      Intention or Question (optional)
                    </label>
                    <input
                      id="tarot-question"
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="e.g., What should I prioritize over the next 3 months?"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-3 text-xs text-[#CFC9BC]">
                    <input
                      type="checkbox"
                      checked={allowReversals}
                      onChange={(e) => setAllowReversals(e.target.checked)}
                      className="accent-[#D4AF37]"
                    />
                    Reversals
                  </label>

                  <button
                    type="button"
                    onClick={() => handleDrawSpread(spreadType)}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 text-xs font-semibold text-[#E5C158] transition-colors hover:bg-[#D4AF37]/20"
                  >
                    <Shuffle className="h-4 w-4" />
                    Shuffle &amp; Draw
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIndices(new Set(drawnCards.map((_, i) => i)))
                    }
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-3.5 text-xs text-[#CFC9BC] hover:bg-white/5"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal All
                  </button>

                  <button
                    type="button"
                    onClick={handleRunTarotReading}
                    disabled={loadingOracle}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-semibold text-[#070A12] transition-colors hover:bg-[#E5C158] disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {loadingOracle ? 'Interpreting...' : 'Interpret with AI'}
                  </button>
                </div>
              </div>
            </div>

            {/* Spread Cards Grid */}
            <div className="celestial-glass rounded-2xl p-6">
              <div className="mb-5 text-center">
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  {SPREAD_DEFINITIONS[spreadType].name}
                </h2>
                <p className="text-xs text-[#8E96AA]">
                  {SPREAD_DEFINITIONS[spreadType].subtitle} — Click any unflipped card to reveal, or click a revealed card to inspect correspondences.
                </p>
              </div>

              <div className="flex flex-wrap items-start justify-center gap-6">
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
              <div className="celestial-glass-gold rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#E5C158]" />
                    <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                      Tarot Oracle Reading
                    </h3>
                    <span className="font-data rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] text-[#E5C158]">
                      {tarotReading.modelUsed}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveReadingToJournal('tarot', tarotReading)}
                      className="min-h-[38px] cursor-pointer rounded-xl border border-[#D4AF37]/40 px-3.5 text-xs font-medium text-[#E5C158] hover:bg-[#D4AF37]/15"
                    >
                      Save to Journal
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('synthesis')}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#070A12] hover:bg-[#E5C158]"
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
            <section className="space-y-5 lg:col-span-5">
              <div className="celestial-glass rounded-2xl p-5">
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  Synthesis Context
                </h2>
                <p className="mt-1 text-xs text-[#8E96AA]">
                  Bridges your live {tradition === 'western' ? 'Western' : 'Vedic'} natal chart, active sky transits, and drawn Tarot archetypes.
                </p>

                <div className="mt-4 rounded-xl border border-white/10 bg-[#080C17]/80 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#E5C158]">{birthInput.name}</span>
                    <span className="font-data text-[11px] text-[#8E96AA]">
                      {birthInput.date} · {birthInput.city}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#CFC9BC]">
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
                    <span className="text-xs font-medium text-[#C7BFA8]">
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
                      className="flex cursor-pointer items-center gap-1 text-xs text-[#E5C158] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Quick 3-Card Redraw
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {drawnCards.map((d, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#F4F1EA]">{d.card.name}</span>
                          <span className="ml-2 text-[11px] text-[#8E96AA]">
                            ({d.positionName})
                          </span>
                        </div>
                        <span className="font-data text-[11px] text-[#E5C158]">
                          {d.card.astrology} {d.reversed ? '· Rx' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Resonances */}
                <div className="mt-4 rounded-xl border border-[#D4AF37]/25 bg-[#D4AF37]/5 p-3.5">
                  <p className="text-xs font-semibold text-[#E5C158]">
                    Detected Astro-Tarot Resonances ({liveResonances.length})
                  </p>
                  {liveResonances.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-xs text-[#CFC9BC]">
                      {liveResonances.map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#D4AF37]">•</span>
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-[#8E96AA]">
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
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleRunSynthesis}
                    disabled={loadingOracle}
                    className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#070A12] transition-colors hover:bg-[#E5C158] disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {loadingOracle
                      ? 'Weaving Chart & Tarot...'
                      : 'Generate AI Astro-Tarot Synthesis'}
                  </button>
                </div>
              </div>
            </section>

            {/* Right Synthesis Reading + Interactive Follow-up Chat */}
            <section className="space-y-5 lg:col-span-7">
              <div className="celestial-glass-gold rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                      Unified Observatory Reading
                    </h2>
                    {synthesisReading && (
                      <span className="font-data text-[11px] text-[#E5C158]">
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
                      className="min-h-[38px] cursor-pointer rounded-xl border border-[#D4AF37]/40 px-3.5 text-xs font-medium text-[#E5C158] hover:bg-[#D4AF37]/15"
                    >
                      Save to Journal
                    </button>
                  )}
                </div>

                {synthesisReading ? (
                  <MarkdownRenderer content={synthesisReading.content} />
                ) : (
                  <div className="py-12 text-center">
                    <Sparkles className="mx-auto h-8 w-8 text-[#D4AF37]/60" />
                    <p className="mt-3 text-sm text-[#CFC9BC]">
                      Click <strong>Generate AI Astro-Tarot Synthesis</strong> to weave your natal chart, live transits, and Tarot spread into one coherent reading.
                    </p>
                  </div>
                )}
              </div>

              {/* Follow-up Oracle Dialogue */}
              <div className="celestial-glass rounded-2xl p-5">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#E5C158]" />
                  <h3 className="font-editorial text-lg font-semibold text-[#F4F1EA]">
                    Ask the Oracle Follow-Up Questions
                  </h3>
                </div>

                {chatHistory.length > 0 && (
                  <div className="mb-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                    {chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`rounded-xl p-3.5 text-xs ${
                          msg.role === 'user'
                            ? 'ml-8 border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F4F1EA]'
                            : 'mr-4 border border-white/10 bg-[#080C17]/80'
                        }`}
                      >
                        <p className="mb-1 text-[10px] font-semibold tracking-wider text-[#E5C158] uppercase">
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
                    className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#090E1B] px-3.5 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    disabled={loadingChat || !chatPrompt.trim()}
                    className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#070A12] hover:bg-[#E5C158] disabled:opacity-50"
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
            <div className="celestial-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  Celestial Reading Journal
                </h2>
                <p className="text-xs text-[#8E96AA]">
                  Stored locally in your browser with personal reflection notes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'daily', 'monthly', 'natal', 'milan', 'tarot', 'synthesis'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setJournalFilter(f)}
                    className={`min-h-[38px] cursor-pointer rounded-lg px-3 text-xs font-medium capitalize ${
                      journalFilter === f
                        ? 'bg-[#D4AF37] text-[#070A12] font-semibold'
                        : 'border border-white/15 text-[#CFC9BC] hover:bg-white/5'
                    }`}
                  >
                    {f}
                  </button>
                ))}
                {journal.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportJournal}
                    className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 px-3 text-xs font-medium text-[#E5C158] hover:bg-[#D4AF37]/10"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                )}
              </div>
            </div>

            {filteredJournal.length === 0 ? (
              <div className="celestial-glass rounded-2xl p-12 text-center">
                <BookOpen className="mx-auto h-8 w-8 text-[#D4AF37]/60" />
                <p className="mt-3 text-sm text-[#CFC9BC]">
                  No saved readings yet. Generate a Natal, Tarot, or Synthesis reading and click <strong>Save to Journal</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredJournal.map((entry) => (
                  <article key={entry.id} className="celestial-glass rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#E5C158] uppercase">
                            {entry.mode} · {entry.tradition}
                          </span>
                          <span className="font-data text-[11px] text-[#8E96AA]">
                            {new Date(entry.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <h3 className="font-editorial mt-1.5 text-xl font-semibold text-[#F4F1EA]">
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
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#8E96AA] hover:bg-rose-500/15 hover:text-rose-300"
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
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-[#CFC9BC]"
                          >
                            {c.positionName}: <strong>{c.name}</strong>
                            {c.reversed ? ' (Rx)' : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-4">
                      <MarkdownRenderer content={entry.reading} />
                    </div>

                    <div className="mt-4 border-t border-white/10 pt-3">
                      <label className="block text-[11px] font-medium text-[#A8B0C2]">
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
                        className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080C17] p-2.5 text-xs text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Card Detail Inspection Modal */}
      {inspectedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="celestial-glass-gold w-full max-w-md rounded-2xl p-6">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-medium text-[#D4AF37] uppercase">
                  {inspectedCard.positionName} · {inspectedCard.card.arcana} Arcana
                </p>
                <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  {inspectedCard.card.name}{' '}
                  <span className="text-sm font-normal text-[#A8B0C2]">
                    ({inspectedCard.reversed ? 'Reversed' : 'Upright'})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#A8B0C2] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#CFC9BC]">
              <p className="text-xs text-[#E5C158]">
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
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-[#F4F1EA]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
              <p className="rounded-xl bg-[#080C17]/80 p-3 text-xs text-[#A5C4FF]">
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
