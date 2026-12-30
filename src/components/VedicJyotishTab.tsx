import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Clock, HeartHandshake, ShieldCheck, Sparkles, SunMoon } from 'lucide-react';
import { calculateNatalChart, isValidYmd } from '../../shared/astrologyEngine';
import {
  deduceAshtakavargaStory,
  deduceDashaPrediction,
  deduceDivisionalStory,
  deduceGocharaRowMeaning,
  deduceMilanMeaning,
  deducePanchangAndMuhurtaMeaning,
  deduceShadbalaMeaning,
} from '../../shared/chartDeduction';
import type {
  BirthInput,
  DashaPeriod,
  NatalChart,
  OracleReadingRequest,
  OracleReadingResponse,
} from '../../shared/types';
import {
  calculateAshtakavarga,
  calculateAshtakootaMilan,
  calculateDailyMuhurta,
  calculateDivisionalChart,
  calculateGochara,
  calculateMonthlyCalendar,
  calculatePanchang,
  calculateShadbala,
  calculateVarshaphal,
  calculateVimshottariDasha,
  calculateYoginiDasha,
  detectVedicYogas,
  getAntardashasForMahadasha,
  getPratyantardashasForAntardasha,
  getSookshmaDashasForPratyantardasha,
  getTimeTestingCheckpoints,
} from '../../shared/vedicEngine';

const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];
import { AskOraclePanel } from './AskOraclePanel';
import { KundliChartSvg, type KundliStyle } from './KundliChartSvg';
import { LocationSearchField } from './LocationSearchField';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Props {
  chart: NatalChart;
  profiles: BirthInput[];
  proTelemetry?: boolean;
  onToggleProTelemetry?: (val: boolean) => void;
  onCallOracle: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
  ) => Promise<OracleReadingResponse>;
  onStreamOracle?: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
    onProgress: (partial: OracleReadingResponse) => void,
  ) => Promise<OracleReadingResponse>;
  onSaveToJournal: (
    mode: 'milan' | 'chat',
    response: OracleReadingResponse,
    customTitle?: string,
  ) => void;
}

export function VedicJyotishTab({
  chart,
  profiles,
  proTelemetry = true,
  onToggleProTelemetry,
  onCallOracle,
  onStreamOracle,
  onSaveToJournal,
}: Props) {
  const [kundliStyle, setKundliStyle] = useState<KundliStyle>('north');
  const [division, setDivision] = useState<'D1' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12' | 'SR'>('D1');
  const [selectedMaha, setSelectedMaha] = useState<DashaPeriod | null>(null);
  const [selectedAntar, setSelectedAntar] = useState<DashaPeriod | null>(null);
  const [selectedPratyantar, setSelectedPratyantar] = useState<DashaPeriod | null>(null);

  // Partner Birth Input for Kundli Milan
  const [partnerInput, setPartnerInput] = useState<BirthInput>({
    name: 'Partner Chart',
    date: '2006-05-14',
    time: '14:30',
    city: 'Mumbai',
    latitude: 19.076,
    longitude: 72.8777,
    timezoneOffsetHours: 5.5,
  });
  const [milanReading, setMilanReading] = useState<OracleReadingResponse | null>(null);
  const [loadingMilan, setLoadingMilan] = useState(false);

  const varshaphal = useMemo(
    () => calculateVarshaphal(chart, new Date().getUTCFullYear()),
    [chart],
  );

  const divisionalChart = useMemo(
    () =>
      division === 'SR'
        ? varshaphal.chart
        : calculateDivisionalChart(chart, division),
    [chart, division, varshaphal],
  );

  const ashtakavarga = useMemo(() => calculateAshtakavarga(chart), [chart]);

  const dasha = useMemo(() => calculateVimshottariDasha(chart), [chart]);
  const activeMaha = selectedMaha ?? dasha.currentMahadasha;
  const antardashas = useMemo(() => {
    if (
      activeMaha.lord === dasha.currentMahadasha.lord &&
      activeMaha.startDate === dasha.currentMahadasha.startDate
    ) {
      return dasha.currentAntardashas;
    }
    return getAntardashasForMahadasha(activeMaha);
  }, [activeMaha, dasha]);

  const activeAntar = selectedAntar ?? antardashas.find((a) => a.isCurrent) ?? antardashas[0];
  const pratyantardashas = useMemo(
    () => getPratyantardashasForAntardasha(activeAntar),
    [activeAntar],
  );
  const activePratyantar =
    selectedPratyantar ?? pratyantardashas.find((p) => p.isCurrent) ?? pratyantardashas[0] ?? null;

  const sookshmadashas = useMemo(
    () => (activePratyantar ? getSookshmaDashasForPratyantardasha(activePratyantar) : []),
    [activePratyantar],
  );
  const yogini = useMemo(() => calculateYoginiDasha(chart), [chart]);

  const dashaPrediction = useMemo(
    () => deduceDashaPrediction(chart, activeMaha, activeAntar, activePratyantar),
    [chart, activeMaha, activeAntar, activePratyantar],
  );

  const gochara = useMemo(() => calculateGochara(chart), [chart]);
  const yogas = useMemo(() => detectVedicYogas(chart), [chart]);

  const panchang = useMemo(
    () => calculatePanchang(new Date(), chart.input.timezoneOffsetHours),
    [chart.input.timezoneOffsetHours],
  );
  const muhurta = useMemo(
    () =>
      calculateDailyMuhurta(
        new Date(),
        chart.input.latitude,
        chart.input.longitude,
        chart.input.timezoneOffsetHours,
      ),
    [chart.input.latitude, chart.input.longitude, chart.input.timezoneOffsetHours],
  );
  const panchangMeaning = useMemo(
    () => deducePanchangAndMuhurtaMeaning(panchang, muhurta),
    [panchang, muhurta],
  );
  const shadbala = useMemo(() => calculateShadbala(chart), [chart]);
  const shadbalaMeaning = useMemo(() => deduceShadbalaMeaning(shadbala), [shadbala]);
  const monthlyCalendar = useMemo(() => calculateMonthlyCalendar(chart, new Date(), 30), [chart]);
  const [selectedCalIdx, setSelectedCalIdx] = useState(0);
  const timeCheckpoints = useMemo(() => getTimeTestingCheckpoints(chart), [chart]);
  const [verifiedCheckpoints, setVerifiedCheckpoints] = useState<Record<string, boolean>>({});

  const partnerChart = useMemo(() => {
    const safeLat = Number.isFinite(partnerInput.latitude)
      ? Math.max(-89.9, Math.min(89.9, partnerInput.latitude))
      : 28.6139;
    const safeLon = Number.isFinite(partnerInput.longitude)
      ? Math.max(-180, Math.min(180, partnerInput.longitude))
      : 77.209;
    const safeTz = Number.isFinite(partnerInput.timezoneOffsetHours)
      ? Math.max(-12, Math.min(14, partnerInput.timezoneOffsetHours))
      : 0;
    const safePartner: BirthInput = {
      ...partnerInput,
      date: isValidYmd(partnerInput.date) ? partnerInput.date : '2000-01-01',
      time: /^\d{2}:\d{2}$/.test(partnerInput.time) ? partnerInput.time : '12:00',
      latitude: safeLat,
      longitude: safeLon,
      timezoneOffsetHours: safeTz,
    };
    return calculateNatalChart(safePartner);
  }, [partnerInput]);

  const milan = useMemo(
    () => calculateAshtakootaMilan(chart, partnerChart),
    [chart, partnerChart],
  );
  const milanMeaning = useMemo(
    () => deduceMilanMeaning(milan, chart.input.name, partnerInput.name),
    [milan, chart.input.name, partnerInput.name],
  );
  const [milanError, setMilanError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedMaha(null);
    setSelectedAntar(null);
    setSelectedPratyantar(null);
    setMilanReading(null);
    setMilanError(null);
  }, [chart.utcIso, chart.ayanamsa, chart.input.nodeType]);

  async function handleRunMilanReading() {
    setLoadingMilan(true);
    setMilanError(null);
    try {
      const res = await onCallOracle({
        mode: 'milan',
        tradition: 'vedic',
        chart,
        partnerChart,
        milanResult: milan,
      });
      setMilanReading(res);
    } catch (err) {
      setMilanError(err instanceof Error ? err.message : 'Compatibility analysis failed.');
    } finally {
      setLoadingMilan(false);
    }
  }

  return (
    <div className="space-y-6">
      {onToggleProTelemetry && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/70 px-4 py-2 text-xs">
          <span className="font-data text-[11px] text-[#9BA3B8]">
            JYOTISH VIEW:{' '}
            <strong className="text-white">
              {proTelemetry ? 'Full Telemetry + Tables' : 'Simple Plain-English Mode'}
            </strong>
          </span>
          <div className="flex rounded-md border border-white/15 bg-black p-0.5 font-data text-[10px]">
            <button
              type="button"
              onClick={() => onToggleProTelemetry(false)}
              className={`cursor-pointer rounded px-2.5 py-1 uppercase ${
                !proTelemetry ? 'bg-white text-black font-semibold' : 'text-[#9BA3B8] hover:text-white'
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => onToggleProTelemetry(true)}
              className={`cursor-pointer rounded px-2.5 py-1 uppercase ${
                proTelemetry ? 'bg-white text-black font-semibold' : 'text-[#9BA3B8] hover:text-white'
              }`}
            >
              Full Telemetry
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Kundli Chart + Panchang */}
      <section className="min-w-0 space-y-6 lg:col-span-5">
        <div className="celestial-glass rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                Vedic Kundli
              </h2>
              <p className="font-data text-[11px] text-[#9BA3B8]">{divisionalChart.label}</p>
            </div>
            <div className="flex rounded-lg border border-white/15 bg-black/90 p-0.5">
              {(['north', 'south'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setKundliStyle(st)}
                  className={`min-h-[34px] cursor-pointer rounded-md px-2.5 text-xs font-medium capitalize transition-colors ${
                    kundliStyle === st
                      ? 'bg-white text-black font-semibold'
                      : 'text-[#9BA3B8] hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Division Selector */}
          <div className="my-3 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {(['D1', 'D4', 'D7', 'D9', 'D10', 'D12', 'SR'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setDivision(div)}
                title={
                  div === 'D1'
                    ? 'Birth Chart'
                    : div === 'D4'
                      ? 'Property & Home'
                      : div === 'D7'
                        ? 'Creativity & Children'
                        : div === 'D9'
                          ? 'Marriage & Dharma'
                          : div === 'D10'
                            ? 'Career & Status'
                            : div === 'D12'
                              ? 'Parents & Roots'
                              : 'Annual Solar Return'
                }
                className={`min-h-[36px] cursor-pointer rounded-lg text-[11px] font-semibold transition-colors ${
                  division === div
                    ? 'bg-white text-black'
                    : 'border border-white/15 bg-black/70 text-[#CBD2E0] hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                {div === 'SR' ? 'Varsha' : div}
              </button>
            ))}
          </div>

          <KundliChartSvg chart={divisionalChart} styleMode={kundliStyle} />

          <div className="mt-3 rounded-lg border border-white/15 bg-black/85 p-3 text-xs">
            <p className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
              What This Chart Means
            </p>
            <p className="mt-1 leading-relaxed text-[#D4D8E3]">
              {deduceDivisionalStory(chart, divisionalChart, {
                munthaHouse: varshaphal.munthaHouse,
                solarReturnLocalIso: varshaphal.solarReturnLocalIso,
              })}
            </p>
          </div>

          {division === 'SR' && (
            <div className="mt-3 rounded-lg border border-purple-400/35 bg-purple-500/10 p-3 text-xs">
              <p className="font-semibold text-[#C084FC]">
                {varshaphal.year} Solar Return ({varshaphal.solarReturnLocalIso})
              </p>
              <p className="mt-1 text-[#CBD2E0]">
                Varsha Lagna: <strong className="text-white">{varshaphal.varshaLagnaSign}</strong> · Muntha:{' '}
                <strong className="text-white">{varshaphal.munthaSign}</strong> (House {varshaphal.munthaHouse})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {varshaphal.muddaDashas.slice(0, 5).map((m) => (
                  <span
                    key={`${m.lord}-${m.startDate}`}
                    className={`rounded px-1.5 py-0.5 font-data text-[10px] ${
                      m.isCurrent ? 'bg-white text-black font-semibold' : 'bg-white/10 text-[#CBD2E0]'
                    }`}
                  >
                    {m.lord}: {m.startDate.slice(5)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-1.5 text-[11px]">
            {divisionalChart.placements.slice(0, 9).map((p) => (
              <div
                key={p.planet}
                className="rounded-lg border border-white/10 bg-black/75 px-2 py-1.5"
              >
                <span className="font-semibold text-[#67E8F9]">{p.symbol}</span>{' '}
                <span className="text-white">{p.planet.split(' ')[0]}</span>
                <p className="font-data text-[10px] text-[#9BA3B8]">
                  {p.vedicSignName} · H{p.house}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Panchang */}
        <div className="celestial-glass-gold rounded-xl p-5">
          <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2.5">
            <div className="flex items-center gap-2">
              <SunMoon className="h-4 w-4 text-[#67E8F9]" />
              <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                Today&apos;s Panchang
              </h3>
            </div>
            <span className="font-data text-[11px] text-[#A3ACBE]">{panchang.dateIso}</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-white/10 bg-black/80 p-3">
              <span className="font-data text-[10px] text-[#9BA3B8] uppercase">Vara (Day)</span>
              <p className="mt-0.5 font-medium text-white">{panchang.vara}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/80 p-3">
              <span className="font-data text-[10px] text-[#9BA3B8] uppercase">Tithi ({panchang.paksha})</span>
              <p className="mt-0.5 font-medium text-[#67E8F9]">
                {panchang.tithiName} (#{panchang.tithiNumber})
              </p>
              <p className="font-data mt-0.5 text-[10px] text-[#9BA3B8]">
                Ends {panchang.tithiEndsAt}
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/80 p-3">
              <span className="font-data text-[10px] text-[#9BA3B8] uppercase">Nakshatra</span>
              <p className="mt-0.5 font-medium text-[#C084FC]">
                {panchang.nakshatra} · Pada {panchang.nakshatraPada}
              </p>
              <p className="font-data mt-0.5 text-[10px] text-[#9BA3B8]">
                Ends {panchang.nakshatraEndsAt}
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/80 p-3">
              <span className="font-data text-[10px] text-[#9BA3B8] uppercase">Yoga &amp; Karana</span>
              <p className="mt-0.5 font-medium text-white">
                {panchang.yoga} / {panchang.karana}
              </p>
              <p className="font-data mt-0.5 text-[10px] text-[#9BA3B8]">
                Yoga ends {panchang.yogaEndsAt}
              </p>
            </div>
          </div>

          {/* Drik Panchang Style Muhurta & Choghadiya */}
          <div className="mt-4 border-t border-white/15 pt-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-data text-[11px]">
              <span className="text-[#CBD2E0]">
                ☀ Rise <strong className="text-white">{muhurta.sunrise}</strong> · Set{' '}
                <strong className="text-white">{muhurta.sunset}</strong>
              </span>
              <span className="text-[#C084FC]">
                {muhurta.moonPhaseName} ({muhurta.moonIlluminationPct}%)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-2.5">
                <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                  Abhijit Muhurta
                </p>
                <p className="font-data mt-0.5 font-semibold text-white">
                  {muhurta.abhijitMuhurta.startTime}–{muhurta.abhijitMuhurta.endTime}
                </p>
              </div>
              <div className="rounded-lg border border-pink-400/35 bg-pink-500/10 p-2.5">
                <p className="font-data text-[10px] font-semibold text-pink-300 uppercase">
                  Rahu Kaal (Avoid)
                </p>
                <p className="font-data mt-0.5 font-semibold text-white">
                  {muhurta.rahuKaal.startTime}–{muhurta.rahuKaal.endTime}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <div className="mb-1.5 flex items-center gap-1.5 font-data text-[10px] text-[#9BA3B8] uppercase">
                <Clock className="h-3 w-3 text-[#67E8F9]" />
                <span>Daytime Choghadiya Windows</span>
              </div>
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                {muhurta.choghadiyaDay.map((slot, idx) => (
                  <div
                    key={idx}
                    className={`rounded border px-1.5 py-1 text-center ${
                      slot.favorable
                        ? 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                        : 'border-white/10 bg-black/75 text-[#9BA3B8]'
                    }`}
                  >
                    <p className="font-semibold">{slot.name}</p>
                    <p className="font-data text-[9px] opacity-85">{slot.startTime}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 space-y-1.5 rounded-lg border border-cyan-400/25 bg-black/80 p-3 text-[11px] leading-relaxed text-[#CBD2E0]">
              <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                Plain-English Daily Guide
              </p>
              <p>{panchangMeaning.summary}</p>
              <p>
                <strong className="text-cyan-300">Best Window:</strong> {panchangMeaning.bestWindowTip}
              </p>
              <p>
                <strong className="text-pink-300">Timing Note:</strong> {panchangMeaning.avoidTip}
              </p>
            </div>
          </div>
        </div>

        {/* Birth-Time Verification ("Time Testing" inspired by The Pattern & AstroSage) */}
        <div className="celestial-glass rounded-xl p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-white/15 pb-2.5">
            <ShieldCheck className="h-4 w-4 text-[#67E8F9]" />
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                Birth-Time Verification
              </h3>
              <p className="text-[11px] text-[#9BA3B8]">
                Check past &amp; active Dasha shifts against real-world life milestones
              </p>
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            {timeCheckpoints.map((cp) => {
              const checked = Boolean(verifiedCheckpoints[cp.period]);
              return (
                <div
                  key={`${cp.period}-${cp.startDate}`}
                  className={`rounded-lg border p-3 ${
                    cp.isCurrent
                      ? 'border-cyan-400/40 bg-cyan-500/10'
                      : 'border-white/10 bg-black/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{cp.period}</span>
                    <span className="font-data text-[10px] text-[#C084FC]">
                      {cp.startDate.slice(0, 7)} → {cp.endDate.slice(0, 7)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#CBD2E0]">{cp.promptQuestion}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setVerifiedCheckpoints((prev) => ({
                        ...prev,
                        [cp.period]: !prev[cp.period],
                      }))
                    }
                    className={`mt-2 cursor-pointer rounded border px-2.5 py-1 font-data text-[10px] transition-colors ${
                      checked
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/20 text-[#9BA3B8] hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {checked ? '✓ Confirmed Match' : 'Mark as Matched'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Shadbala 6-Fold Planetary Strength */}
        <div className="celestial-glass rounded-xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
            <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
              Planetary Strength {proTelemetry ? '(Shadbala Rupas)' : ''}
            </h3>
            {proTelemetry && (
              <span className="font-data text-[11px] text-[#9BA3B8]">
                100%+ exceeds Parashari min
              </span>
            )}
          </div>
          <div className="space-y-2.5">
            {shadbala.map((item) => (
              <div key={item.planet} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-white">
                    {item.planet}{' '}
                    {proTelemetry && (
                      <span className="font-data text-[10px] text-[#9BA3B8]">
                        (S:{item.sthanaBala} D:{item.digBala} K:{item.kalaBala})
                      </span>
                    )}
                  </span>
                  <span className="font-data text-[11px]">
                    <strong
                      className={
                        item.status === 'Strong'
                          ? 'text-cyan-300'
                          : item.status === 'Balanced'
                            ? 'text-white'
                            : 'text-pink-300'
                      }
                    >
                      {proTelemetry ? item.totalRupas : item.status}
                    </strong>{' '}
                    <span className="text-[#9BA3B8]">
                      {proTelemetry ? `/ ${item.requiredRupas} (${item.percentage}%)` : `(${item.percentage}%)`}
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${
                      item.status === 'Strong'
                        ? 'bg-gradient-to-r from-cyan-400 to-purple-400'
                        : item.status === 'Balanced'
                          ? 'bg-white/75'
                          : 'bg-pink-400/80'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((item.percentage / 140) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-lg border border-cyan-400/25 bg-black/75 p-3 text-[11px] leading-relaxed text-[#CBD2E0]">
            <strong className="text-[#67E8F9]">What This Means:</strong> {shadbalaMeaning}
          </p>
        </div>

        {/* Detected Vedic Yogas */}
        <div className="celestial-glass rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
            Detected Vedic Yogas
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {yogas.length > 0 ? (
              yogas.map((y) => (
                <div key={y.name} className="rounded-lg border border-white/10 bg-black/75 p-2.5">
                  <p className="font-semibold text-[#67E8F9]">
                    {y.name}{' '}
                    <span className="font-data text-[10px] font-normal text-[#C084FC]">
                      ({y.planets.join(', ')})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#CBD2E0]">{y.effect}</p>
                </div>
              ))
            ) : (
              <p className="text-[#9BA3B8]">
                No classical Mahapurusha or Gajakesari yogas detected in D1.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Right Column: Ask Oracle Q&A + Vimshottari Dasha + Kundli Milan */}
      <section className="min-w-0 space-y-6 lg:col-span-7">
        <AskOraclePanel
          chart={chart}
          tradition="vedic"
          onCallOracle={onCallOracle}
          onStreamOracle={onStreamOracle}
          onSaveToJournal={onSaveToJournal}
        />

        {/* Vimshottari Dasha */}
        <div className="celestial-glass rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#67E8F9]" />
              <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
                Vimshottari Dasha Timeline
              </h2>
            </div>
            <span className="font-data text-[11px] text-[#C084FC]">
              Janma Nakshatra: {dasha.birthNakshatra} ({dasha.birthNakshatraLord})
            </span>
          </div>

          <div className="mt-4 rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
                {selectedMaha || selectedAntar || selectedPratyantar
                  ? 'Selected Planetary Period & Event Forecast'
                  : 'Currently Running Planetary Period & Event Forecast'}
              </p>
              {(selectedMaha || selectedAntar || selectedPratyantar) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaha(null);
                    setSelectedAntar(null);
                    setSelectedPratyantar(null);
                  }}
                  className="cursor-pointer font-data text-[10px] text-cyan-200 underline hover:text-white"
                >
                  Jump to Current Active Period
                </button>
              )}
            </div>
            <p className="mt-1 text-sm font-semibold text-white">
              {activeMaha.lord} Mahadasha{' '}
              <span className="font-data text-xs font-normal text-[#CBD2E0]">
                ({activeMaha.startDate} → {activeMaha.endDate})
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#67E8F9]">
              {activeAntar.lord} Antardasha{' '}
              <span className="font-data text-[11px] text-[#CBD2E0]">
                ({activeAntar.startDate} → {activeAntar.endDate})
              </span>
            </p>
            {activePratyantar && (
              <p className="mt-0.5 text-xs text-[#C084FC]">
                {activePratyantar.lord} Pratyantardasha{' '}
                <span className="font-data text-[11px] text-[#CBD2E0]">
                  ({activePratyantar.startDate} → {activePratyantar.endDate})
                </span>
              </p>
            )}
            <div className="mt-3 space-y-2 border-t border-white/15 pt-2.5 text-[11px] leading-relaxed text-[#CBD2E0]">
              <p className="text-[#9BA3B8]">{dashaPrediction.whatIsDasha}</p>
              <p className="font-medium text-white">{dashaPrediction.headline}</p>
              <div className="space-y-1 rounded-lg border border-white/10 bg-black/65 p-2.5">
                <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                  What This Period Brings & Predicts
                </p>
                {dashaPrediction.likelyEvents.map((ev, i) => (
                  <p key={i}>• {ev}</p>
                ))}
              </div>
              <p>
                <strong className="text-pink-300">Watch Out:</strong> {dashaPrediction.watchOut}{' '}
                <strong className="text-cyan-300">Best Move:</strong> {dashaPrediction.bestMove}
              </p>
            </div>
          </div>

          {/* 9 Mahadashas */}
          <p className="mt-4 text-[11px] text-[#9BA3B8]">
            Click any Mahadasha → Antardasha → Pratyantardasha to see exact dates and what events that window triggers:
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-9">
            {dasha.mahadashas.map((m) => {
              const isSelected =
                activeMaha.lord === m.lord && activeMaha.startDate === m.startDate;
              return (
                <button
                  key={`${m.lord}-${m.startDate}`}
                  type="button"
                  onClick={() => {
                    setSelectedMaha(m);
                    setSelectedAntar(null);
                    setSelectedPratyantar(null);
                  }}
                  className={`min-h-[54px] cursor-pointer rounded-lg border p-2 text-center transition-colors ${
                    isSelected
                      ? 'border-white bg-white text-black'
                      : m.isCurrent
                        ? 'border-cyan-400/55 bg-cyan-500/15 text-white'
                        : 'border-white/15 bg-black/75 text-[#CBD2E0] hover:border-white/40 hover:text-white'
                  }`}
                >
                  <p className="text-xs font-semibold">{m.lord}</p>
                  <p className={`font-data mt-0.5 text-[10px] ${isSelected ? 'text-black/75' : 'text-[#9BA3B8]'}`}>
                    {m.startDate.slice(0, 4)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Antardasha Sub-periods */}
          <div className="mt-4">
            <h4 className="font-data text-xs font-semibold text-[#67E8F9] uppercase">
              {activeMaha.lord} Mahadasha → Antardasha Sub-Periods
            </h4>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {antardashas.map((a) => {
                const isAntarSelected =
                  activeAntar.lord === a.lord && activeAntar.startDate === a.startDate;
                return (
                  <button
                    key={`${a.lord}-${a.startDate}`}
                    type="button"
                    onClick={() => {
                      setSelectedAntar(a);
                      setSelectedPratyantar(null);
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                      isAntarSelected
                        ? 'border-white bg-white text-black font-semibold'
                        : a.isCurrent
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-black/70 text-[#CBD2E0] hover:border-white/30'
                    }`}
                  >
                    <span className="font-medium">
                      {activeMaha.lord} / {a.lord}
                    </span>
                    <span className={`font-data text-[10px] ${isAntarSelected ? 'text-black/75' : 'text-[#9BA3B8]'}`}>
                      {a.startDate.slice(0, 7)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pratyantardasha Sub-periods */}
          <div className="mt-4">
            <h4 className="font-data text-xs font-semibold text-[#C084FC] uppercase">
              {activeMaha.lord} / {activeAntar.lord} → Pratyantardasha Windows (Click to Preview Events)
            </h4>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {pratyantardashas.map((p) => {
                const isPratyantarSelected =
                  activePratyantar?.lord === p.lord &&
                  activePratyantar?.startDate === p.startDate;
                return (
                  <button
                    key={`${p.lord}-${p.startDate}`}
                    type="button"
                    onClick={() => setSelectedPratyantar(p)}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors ${
                      isPratyantarSelected
                        ? 'border-white bg-white font-semibold text-black'
                        : p.isCurrent
                          ? 'border-purple-400/60 bg-purple-500/20 text-white'
                          : 'border-white/10 bg-black/65 text-[#A3ACBE] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <span className="font-medium">{p.lord}</span>
                    <span
                      className={`font-data text-[10px] ${
                        isPratyantarSelected ? 'text-black/75' : ''
                      }`}
                    >
                      {p.startDate}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4th-Level Sookshma Dasha */}
          {proTelemetry && activePratyantar && sookshmadashas.length > 0 && (
            <div className="mt-4">
              <h4 className="font-data text-[11px] font-semibold text-[#F472B6] uppercase">
                {activeMaha.lord} / {activeAntar.lord} / {activePratyantar.lord} → 4th-Level Sookshma Windows
              </h4>
              <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9">
                {sookshmadashas.map((s) => (
                  <div
                    key={`${s.lord}-${s.startDate}`}
                    className={`rounded-lg border px-2 py-1 text-center text-[10px] ${
                      s.isCurrent
                        ? 'border-pink-400/60 bg-pink-500/20 text-white font-semibold'
                        : 'border-white/10 bg-black/70 text-[#9BA3B8]'
                    }`}
                  >
                    <p>{s.lord}</p>
                    <p className="font-data text-[9px] opacity-80">{s.startDate.slice(5)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 36-Year Yogini Dasha Cross-Check */}
          <div className="mt-4 rounded-lg border border-purple-400/30 bg-purple-500/10 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-data text-[10px] font-semibold text-[#C084FC] uppercase">
                Yogini Dasha Cross-Check (36-Year Cycle)
              </span>
              <span className="font-data text-[11px] text-white">
                {yogini.currentYogini.yogini} ({yogini.currentYogini.lord}) ·{' '}
                {yogini.currentYogini.startDate} → {yogini.currentYogini.endDate}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#CBD2E0]">{yogini.currentYogini.theme}</p>
          </div>
        </div>

        {/* Gochara (Moon Transits) & Sade Sati */}
        <div className="celestial-glass rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
            Gochara &amp; Sade Sati
          </h3>
          <p className="mt-1 text-xs font-medium text-[#67E8F9]">
            {gochara.sadeSatiStatus}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#9BA3B8]">
            Gochara checks where sky planets sit relative to your birth Moon — showing whether real-world conditions give tailwinds or ask for patience.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {gochara.transits.map((g) => (
              <div
                key={g.planet}
                className="rounded-lg border border-white/10 bg-black/75 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-white">
                    {g.planet} <span className="text-[#9BA3B8]">in {g.currentSign.split(' ')[0]}</span>
                  </span>
                  <span
                    className={`font-data text-[11px] ${
                      g.favorable ? 'text-cyan-300' : 'text-pink-300'
                    }`}
                  >
                    M:H{g.houseFromMoon} · {g.bindus ?? 4}/8B
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#CBD2E0]">
                  {deduceGocharaRowMeaning(g)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Sarvashtakavarga Bindu Strength Table */}
        <div className="celestial-glass rounded-xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
            <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
              Life-House Support {proTelemetry ? '(Ashtakavarga 337)' : ''}
            </h3>
            {proTelemetry && (
              <span className="font-data text-[11px] text-[#9BA3B8]">
                &ge; 30 strong transit gains · &lt; 25 requires caution
              </span>
            )}
          </div>
          {proTelemetry && (
            <div className="overflow-x-auto">
              <table className="w-full text-center font-data text-[11px]">
                <thead>
                  <tr className="border-b border-white/15 text-[#9BA3B8]">
                    <th className="py-1.5 pr-2 text-left font-sans">Planet</th>
                    {ashtakavarga.signs.map((s, idx) => (
                      <th key={s} className="px-1 py-1.5" title={s}>
                        {SIGN_ABBR[idx]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {Object.entries(ashtakavarga.planets).map(([planetName, row]) => (
                    <tr key={planetName}>
                      <td className="py-1.5 pr-2 text-left font-sans text-[#CBD2E0]">
                        {planetName}
                      </td>
                      {row.map((val, i) => (
                        <td key={i} className="px-1 py-1.5 text-[#A3ACBE]">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t border-cyan-400/40 bg-cyan-500/10 font-semibold">
                    <td className="py-2 pr-2 text-left font-sans text-[#67E8F9]">Sarva</td>
                    {ashtakavarga.sarvashtakavarga.map((tot, i) => (
                      <td
                        key={i}
                        className={`px-1 py-2 ${
                          tot >= 30
                            ? 'text-cyan-300'
                            : tot <= 24
                              ? 'text-pink-400'
                              : 'text-white'
                        }`}
                      >
                        {tot}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 rounded-lg border border-white/15 bg-black/85 p-3 text-xs leading-relaxed text-[#CBD2E0]">
            <strong className="text-[#67E8F9]">What These Numbers Mean: </strong>
            {deduceAshtakavargaStory(chart, ashtakavarga)}
          </p>
        </div>

        {/* 30-Day Opportunity & Caution Calendar Matrix */}
        <div className="celestial-glass rounded-xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
            <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
              30-Day Transit &amp; Tara Heatmap
            </h3>
            <div className="flex items-center gap-2 font-data text-[10px]">
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-300">Golden</span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[#CBD2E0]">Balanced</span>
              <span className="rounded bg-pink-500/20 px-2 py-0.5 text-pink-300">Mindful</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-6">
            {monthlyCalendar.map((day, idx) => {
              const selected = idx === selectedCalIdx;
              const style =
                day.dayRating === 'Golden'
                  ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                  : day.dayRating === 'Mindful'
                    ? 'border-pink-400/40 bg-pink-500/10 text-pink-200'
                    : 'border-white/15 bg-black/75 text-[#CBD2E0]';
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedCalIdx(idx)}
                  className={`cursor-pointer rounded-lg border p-1.5 text-left transition-colors ${style} ${
                    selected ? 'ring-2 ring-white' : 'hover:border-white/45'
                  }`}
                >
                  <div className="flex items-center justify-between font-data text-[10px]">
                    <span className="font-semibold">{day.dayLabel}</span>
                    {day.exactPeaks.length > 0 && <span className="text-[#FBBF24]">★</span>}
                  </div>
                  <p className="mt-0.5 truncate text-[9px] opacity-85">
                    {day.taraName} · {day.moonBindus}B
                  </p>
                </button>
              );
            })}
          </div>

          {monthlyCalendar[selectedCalIdx] && (
            <div className="mt-3 rounded-lg border border-white/15 bg-black/90 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[#67E8F9]">
                  {monthlyCalendar[selectedCalIdx].date} · {monthlyCalendar[selectedCalIdx].dayRating} Day
                </strong>
                <span className="font-data text-[10px] text-[#C084FC]">
                  Moon in {monthlyCalendar[selectedCalIdx].moonSign} (H{monthlyCalendar[selectedCalIdx].moonHouseFromMoon}) ·{' '}
                  {monthlyCalendar[selectedCalIdx].moonBindus}/8 Bindus
                </span>
              </div>
              <p className="mt-1 text-[#CBD2E0]">{monthlyCalendar[selectedCalIdx].summary}</p>
              {monthlyCalendar[selectedCalIdx].exactPeaks.length > 0 && (
                <p className="mt-1 font-data text-[10px] text-[#FBBF24]">
                  Exact Sky Peak: {monthlyCalendar[selectedCalIdx].exactPeaks.join(' | ')}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
      </div>

      {/* Full-Width Kundli Milan Compatibility Studio */}
      <div className="celestial-glass rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-[#F472B6]" />
            <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
              Kundli Milan Compatibility Studio (Ashtakoota 36-Point Match)
            </h2>
          </div>
          <div className="rounded-full border border-cyan-400/45 bg-cyan-500/15 px-3.5 py-1 font-data text-xs font-semibold text-[#67E8F9]">
            {milan.totalPoints} / 36 Gunas
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Studio Column: Partner Inputs + Parihara Readout + CTA */}
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] text-[#A3ACBE]">Load Profile</label>
                <select
                  value=""
                  onChange={(e) => {
                    const found = profiles.find((p) => p.id === e.target.value);
                    if (found) setPartnerInput(found);
                  }}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/20 bg-black px-2 text-xs text-white"
                >
                  <option value="">Custom Partner</option>
                  {profiles.map((p) => (
                    <option key={p.id ?? p.name} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-[#A3ACBE]">Partner Name</label>
                <input
                  type="text"
                  value={partnerInput.name}
                  onChange={(e) => setPartnerInput({ ...partnerInput, name: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/20 bg-black px-2.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A3ACBE]">Birth Date</label>
                <input
                  type="date"
                  value={partnerInput.date}
                  onChange={(e) => setPartnerInput({ ...partnerInput, date: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/20 bg-black px-2 font-data text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A3ACBE]">Birth Time (24h)</label>
                <input
                  type="time"
                  value={partnerInput.time}
                  onChange={(e) => setPartnerInput({ ...partnerInput, time: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/20 bg-black px-2 font-data text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-[#A3ACBE]">Birth Place</label>
                <div className="mt-1">
                  <LocationSearchField
                    compact
                    value={partnerInput.city}
                    date={partnerInput.date}
                    time={partnerInput.time}
                    placeholder="Search partner city..."
                    onSelect={(place) =>
                      setPartnerInput({
                        ...partnerInput,
                        city: place.name,
                        latitude: place.latitude,
                        longitude: place.longitude,
                        timezoneOffsetHours: place.timezoneOffsetHours,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/15 bg-black/75 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#67E8F9]">{milan.verdict}</span>
              <span className="text-[#A3ACBE]">
                Mangal Dosha: {chart.input.name} (
                <strong
                  title={milan.mangalDoshaA.reason}
                  className={milan.mangalDoshaA.hasDosha ? 'text-pink-400' : 'text-cyan-300'}
                >
                  {milan.mangalDoshaA.hasDosha
                    ? 'Yes'
                    : milan.mangalDoshaA.cancelled
                      ? 'Cancelled'
                      : 'No'}
                </strong>
                ) · {partnerInput.name} (
                <strong
                  title={milan.mangalDoshaB.reason}
                  className={milan.mangalDoshaB.hasDosha ? 'text-pink-400' : 'text-cyan-300'}
                >
                  {milan.mangalDoshaB.hasDosha
                    ? 'Yes'
                    : milan.mangalDoshaB.cancelled
                      ? 'Cancelled'
                      : 'No'}
                </strong>
                )
              </span>
            </div>

            <p className="rounded-lg border border-cyan-400/25 bg-black/75 p-3 text-[11px] leading-relaxed text-[#CBD2E0]">
              <strong className="text-[#67E8F9]">Plain-English Compatibility Readout:</strong>{' '}
              {milanMeaning}
            </p>

            <button
              type="button"
              onClick={handleRunMilanReading}
              disabled={loadingMilan}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 font-display text-xs font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loadingMilan ? 'Analyzing Compatibility...' : 'AI Kundli Milan Reading'}
            </button>

            {milanError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {milanError}
              </p>
            )}
          </div>

          {/* Right Studio Column: 8 Kootas Breakdown + AI Output */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/60 p-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/15 text-[10px] text-[#9BA3B8] uppercase">
                    <th className="py-2 pr-3">Koota</th>
                    <th className="py-2 pr-3">{chart.input.name}</th>
                    <th className="py-2 pr-3">{partnerInput.name}</th>
                    <th className="py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {milan.kootas.map((k) => (
                    <tr key={k.name}>
                      <td className="py-2 pr-3 font-medium text-white">{k.name}</td>
                      <td className="py-2 pr-3 text-[#CBD2E0]">{k.personA}</td>
                      <td className="py-2 pr-3 text-[#CBD2E0]">{k.personB}</td>
                      <td className="font-data py-2 text-right text-[#67E8F9]">
                        {k.points} / {k.maxPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {milanReading && (
              <div className="rounded-lg border border-cyan-400/35 bg-black/90 p-4">
                <div className="mb-2 flex items-center justify-between border-b border-white/15 pb-2">
                  <span className="font-data text-[11px] text-[#67E8F9]">
                    {milanReading.modelUsed}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveToJournal(
                        'milan',
                        milanReading,
                        `Kundli Milan: ${chart.input.name} & ${partnerInput.name} (${milan.totalPoints}/36)`,
                      )
                    }
                    className="cursor-pointer rounded-lg border border-white/25 px-2.5 py-1 text-[11px] text-white hover:border-cyan-400 hover:text-cyan-300"
                  >
                    Save to Journal
                  </button>
                </div>
                <MarkdownRenderer content={milanReading.content} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
