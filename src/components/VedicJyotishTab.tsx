import { useMemo, useState } from 'react';
import { CalendarClock, HeartHandshake, Sparkles, SunMoon } from 'lucide-react';
import { calculateNatalChart } from '../../shared/astrologyEngine';
import {
  HOUSE_PLAIN_NAMES,
  deduceAshtakavargaStory,
  deduceDivisionalStory,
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
  calculateDivisionalChart,
  calculateGochara,
  calculatePanchang,
  calculateVarshaphal,
  calculateVimshottariDasha,
  detectVedicYogas,
  getAntardashasForMahadasha,
  getPratyantardashasForAntardasha,
} from '../../shared/vedicEngine';
import { KundliChartSvg, type KundliStyle } from './KundliChartSvg';
import { LocationSearchField } from './LocationSearchField';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Props {
  chart: NatalChart;
  profiles: BirthInput[];
  onCallOracle: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
  ) => Promise<OracleReadingResponse>;
  onSaveToJournal: (
    mode: 'milan',
    response: OracleReadingResponse,
    customTitle?: string,
  ) => void;
}

export function VedicJyotishTab({
  chart,
  profiles,
  onCallOracle,
  onSaveToJournal,
}: Props) {
  const [kundliStyle, setKundliStyle] = useState<KundliStyle>('north');
  const [division, setDivision] = useState<'D1' | 'D9' | 'D10' | 'SR'>('D1');
  const [selectedMaha, setSelectedMaha] = useState<DashaPeriod | null>(null);
  const [selectedAntar, setSelectedAntar] = useState<DashaPeriod | null>(null);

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

  const gochara = useMemo(() => calculateGochara(chart), [chart]);
  const yogas = useMemo(() => detectVedicYogas(chart), [chart]);

  const panchang = useMemo(
    () => calculatePanchang(new Date(), chart.input.timezoneOffsetHours),
    [chart.input.timezoneOffsetHours],
  );

  const partnerChart = useMemo(() => {
    const safePartner: BirthInput = {
      ...partnerInput,
      date: /^\d{4}-\d{2}-\d{2}$/.test(partnerInput.date)
        ? partnerInput.date
        : '2000-01-01',
      time: /^\d{2}:\d{2}$/.test(partnerInput.time) ? partnerInput.time : '12:00',
    };
    return calculateNatalChart(safePartner);
  }, [partnerInput]);

  const milan = useMemo(
    () => calculateAshtakootaMilan(chart, partnerChart),
    [chart, partnerChart],
  );
  const [milanError, setMilanError] = useState<string | null>(null);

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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Kundli Chart + Panchang */}
      <section className="space-y-6 lg:col-span-5">
        <div className="celestial-glass rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Vedic Kundli
              </h2>
              <p className="text-[11px] text-[#8E96AA]">{divisionalChart.label}</p>
            </div>
            <div className="flex rounded-xl border border-white/10 bg-[#070A12]/70 p-0.5">
              {(['north', 'south'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setKundliStyle(st)}
                  className={`min-h-[34px] cursor-pointer rounded-lg px-2.5 text-xs font-medium capitalize ${
                    kundliStyle === st
                      ? 'bg-[#1D2744] text-[#E5C158] border border-[#D4AF37]/30'
                      : 'text-[#8E96AA] hover:text-[#F4F1EA]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Division Selector */}
          <div className="my-3 grid grid-cols-4 gap-1.5">
            {(['D1', 'D9', 'D10', 'SR'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setDivision(div)}
                className={`min-h-[36px] cursor-pointer rounded-lg text-[11px] font-semibold transition-colors ${
                  division === div
                    ? 'bg-[#D4AF37] text-[#070A12]'
                    : 'border border-white/10 bg-white/5 text-[#CFC9BC] hover:bg-white/10'
                }`}
              >
                {div === 'D1'
                  ? 'D1 Rashi'
                  : div === 'D9'
                    ? 'D9 Navamsa'
                    : div === 'D10'
                      ? 'D10 Dashamsa'
                      : 'Varshaphal'}
              </button>
            ))}
          </div>

          <KundliChartSvg chart={divisionalChart} styleMode={kundliStyle} />

          <div className="mt-3 rounded-xl border border-white/10 bg-[#080C17]/80 p-3 text-xs">
            <p className="text-[10px] font-semibold tracking-wider text-[#E5C158] uppercase">
              What This Chart Means
            </p>
            <p className="mt-1 leading-relaxed text-[#CFC9BC]">
              {deduceDivisionalStory(chart, divisionalChart, {
                munthaHouse: varshaphal.munthaHouse,
                solarReturnLocalIso: varshaphal.solarReturnLocalIso,
              })}
            </p>
          </div>

          {division === 'SR' && (
            <div className="mt-3 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3 text-xs">
              <p className="font-semibold text-[#E5C158]">
                {varshaphal.year} Solar Return ({varshaphal.solarReturnLocalIso})
              </p>
              <p className="mt-1 text-[#CFC9BC]">
                Varsha Lagna: <strong>{varshaphal.varshaLagnaSign}</strong> · Muntha:{' '}
                <strong>{varshaphal.munthaSign}</strong> (House {varshaphal.munthaHouse})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {varshaphal.muddaDashas.slice(0, 5).map((m) => (
                  <span
                    key={`${m.lord}-${m.startDate}`}
                    className={`rounded px-1.5 py-0.5 font-data text-[10px] ${
                      m.isCurrent ? 'bg-[#D4AF37] text-[#070A12] font-semibold' : 'bg-white/10 text-[#CFC9BC]'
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
                className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1.5"
              >
                <span className="font-semibold text-[#E5C158]">{p.symbol}</span>{' '}
                <span className="text-[#F4F1EA]">{p.planet.split(' ')[0]}</span>
                <p className="font-data text-[10px] text-[#8E96AA]">
                  {p.vedicSignName} · H{p.house}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Panchang */}
        <div className="celestial-glass-gold rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <SunMoon className="h-4 w-4 text-[#E5C158]" />
              <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                Today&apos;s Panchang
              </h3>
            </div>
            <span className="font-data text-[11px] text-[#A8B0C2]">{panchang.dateIso}</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#080C17]/80 p-3">
              <span className="text-[10px] text-[#8E96AA] uppercase">Vara (Day)</span>
              <p className="mt-0.5 font-medium text-[#F4F1EA]">{panchang.vara}</p>
            </div>
            <div className="rounded-xl bg-[#080C17]/80 p-3">
              <span className="text-[10px] text-[#8E96AA] uppercase">Tithi ({panchang.paksha})</span>
              <p className="mt-0.5 font-medium text-[#E5C158]">
                {panchang.tithiName} (#{panchang.tithiNumber})
              </p>
            </div>
            <div className="rounded-xl bg-[#080C17]/80 p-3">
              <span className="text-[10px] text-[#8E96AA] uppercase">Nakshatra</span>
              <p className="mt-0.5 font-medium text-[#A5C4FF]">
                {panchang.nakshatra} · Pada {panchang.nakshatraPada}
              </p>
            </div>
            <div className="rounded-xl bg-[#080C17]/80 p-3">
              <span className="text-[10px] text-[#8E96AA] uppercase">Yoga &amp; Karana</span>
              <p className="mt-0.5 font-medium text-[#F4F1EA]">
                {panchang.yoga} / {panchang.karana}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Column: Vimshottari Dasha + Kundli Milan */}
      <section className="space-y-6 lg:col-span-7">
        {/* Vimshottari Dasha */}
        <div className="celestial-glass rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#E5C158]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Vimshottari Dasha Timeline
              </h2>
            </div>
            <span className="font-data text-[11px] text-[#A5C4FF]">
              Janma Nakshatra: {dasha.birthNakshatra} ({dasha.birthNakshatraLord})
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3.5 text-xs">
            <p className="text-[10px] font-semibold tracking-wider text-[#E5C158] uppercase">
              Currently Running Planetary Period
            </p>
            <p className="mt-1 text-sm font-semibold text-[#F4F1EA]">
              {dasha.currentMahadasha.lord} Mahadasha{' '}
              <span className="font-data text-xs font-normal text-[#CFC9BC]">
                ({dasha.currentMahadasha.startDate} → {dasha.currentMahadasha.endDate})
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#E5C158]">
              {dasha.currentAntardasha.lord} Antardasha{' '}
              <span className="font-data text-[11px] text-[#CFC9BC]">
                ({dasha.currentAntardasha.startDate} → {dasha.currentAntardasha.endDate})
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#A5C4FF]">
              {dasha.currentPratyantardasha.lord} Pratyantardasha{' '}
              <span className="font-data text-[11px] text-[#CFC9BC]">
                ({dasha.currentPratyantardasha.startDate} → {dasha.currentPratyantardasha.endDate})
              </span>
            </p>
            <p className="mt-2 border-t border-[#D4AF37]/20 pt-2 text-[11px] leading-relaxed text-[#CFC9BC]">
              <strong className="text-[#F4F1EA]">Plain-English Meaning:</strong>{' '}
              {(() => {
                const mdP = chart.planets.find((p) => p.planet === dasha.currentMahadasha.lord);
                const adP = chart.planets.find((p) => p.planet === dasha.currentAntardasha.lord);
                const mdH = mdP?.houseVedic ?? 1;
                const adH = adP?.houseVedic ?? 1;
                return `Your major multi-year chapter (${dasha.currentMahadasha.lord}) focuses on House ${mdH} (${HOUSE_PLAIN_NAMES[mdH].toLowerCase()}), while your current sub-chapter (${dasha.currentAntardasha.lord}) activates House ${adH} (${HOUSE_PLAIN_NAMES[adH].toLowerCase()}).`;
              })()}
            </p>
          </div>

          {/* 9 Mahadashas */}
          <p className="mt-4 text-[11px] text-[#8E96AA]">
            Click any Mahadasha → Antardasha to drill down to exact Pratyantardasha dates:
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
                  }}
                  className={`min-h-[54px] cursor-pointer rounded-xl border p-2 text-center transition-colors ${
                    isSelected
                      ? 'border-[#E5C158] bg-[#D4AF37]/20 text-[#F4F1EA]'
                      : m.isCurrent
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-[#F4F1EA]'
                        : 'border-white/10 bg-white/[0.03] text-[#CFC9BC] hover:bg-white/10'
                  }`}
                >
                  <p className="text-xs font-semibold">{m.lord}</p>
                  <p className="font-data mt-0.5 text-[10px] text-[#8E96AA]">
                    {m.startDate.slice(0, 4)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Antardasha Sub-periods */}
          <div className="mt-4">
            <h4 className="text-xs font-semibold text-[#E5C158]">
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
                    onClick={() => setSelectedAntar(a)}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                      isAntarSelected
                        ? 'border-[#E5C158] bg-[#D4AF37]/20 text-[#F4F1EA]'
                        : a.isCurrent
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-[#F4F1EA]'
                          : 'border-white/5 bg-white/[0.03] text-[#CFC9BC] hover:bg-white/10'
                    }`}
                  >
                    <span className="font-medium">
                      {activeMaha.lord} / {a.lord}
                    </span>
                    <span className="font-data text-[10px] text-[#8E96AA]">
                      {a.startDate.slice(0, 7)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pratyantardasha Sub-periods */}
          <div className="mt-4">
            <h4 className="text-xs font-semibold text-[#A5C4FF]">
              {activeMaha.lord} / {activeAntar.lord} → Pratyantardasha Windows
            </h4>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {pratyantardashas.map((p) => (
                <div
                  key={`${p.lord}-${p.startDate}`}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    p.isCurrent
                      ? 'border-[#A5C4FF]/50 bg-[#A5C4FF]/15 text-[#F4F1EA]'
                      : 'border-white/5 bg-white/[0.02] text-[#A8B0C2]'
                  }`}
                >
                  <span className="font-medium">{p.lord}</span>
                  <span className="font-data text-[10px]">{p.startDate}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Gochara (Moon Transits), Sade Sati & Classical Yogas */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="celestial-glass rounded-2xl p-5">
            <h3 className="font-editorial text-lg font-semibold text-[#F4F1EA]">
              Gochara &amp; Sade Sati
            </h3>
            <p className="mt-1 text-xs font-medium text-[#E5C158]">
              {gochara.sadeSatiStatus}
            </p>
            <div className="mt-3 space-y-1.5 text-xs">
              {gochara.transits.map((g) => (
                <div
                  key={g.planet}
                  className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5"
                >
                  <span className="text-[#F4F1EA]">
                    {g.planet} <span className="text-[#8E96AA]">in {g.currentSign.split(' ')[0]}</span>
                  </span>
                  <span
                    className={`font-data text-[11px] ${
                      g.favorable ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    M:H{g.houseFromMoon} · L:H{g.houseFromLagna}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="celestial-glass rounded-2xl p-5">
            <h3 className="font-editorial text-lg font-semibold text-[#F4F1EA]">
              Detected Vedic Yogas
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {yogas.length > 0 ? (
                yogas.map((y) => (
                  <div key={y.name} className="rounded-lg bg-white/5 p-2.5">
                    <p className="font-semibold text-[#E5C158]">
                      {y.name}{' '}
                      <span className="font-data text-[10px] font-normal text-[#A5C4FF]">
                        ({y.planets.join(', ')})
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#CFC9BC]">{y.effect}</p>
                  </div>
                ))
              ) : (
                <p className="text-[#8E96AA]">
                  No classical Mahapurusha or Gajakesari yogas detected in D1.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Sarvashtakavarga Bindu Strength Table */}
        <div className="celestial-glass rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
              Ashtakavarga Bindus (337 Total)
            </h3>
            <span className="text-[11px] text-[#8E96AA]">
              &ge; 30 strong transit gains · &lt; 25 requires caution
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-center font-data text-[11px]">
              <thead>
                <tr className="border-b border-white/10 text-[#8E96AA]">
                  <th className="py-1.5 pr-2 text-left font-sans">Planet</th>
                  {ashtakavarga.signs.map((s) => (
                    <th key={s} className="px-1 py-1.5">
                      {s.slice(0, 2)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {Object.entries(ashtakavarga.planets).map(([planetName, row]) => (
                  <tr key={planetName}>
                    <td className="py-1.5 pr-2 text-left font-sans text-[#CFC9BC]">
                      {planetName}
                    </td>
                    {row.map((val, i) => (
                      <td key={i} className="px-1 py-1.5 text-[#A8B0C2]">
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-[#D4AF37]/30 bg-[#D4AF37]/10 font-semibold">
                  <td className="py-2 pr-2 text-left font-sans text-[#E5C158]">Sarva</td>
                  {ashtakavarga.sarvashtakavarga.map((tot, i) => (
                    <td
                      key={i}
                      className={`px-1 py-2 ${
                        tot >= 30
                          ? 'text-emerald-300'
                          : tot <= 24
                            ? 'text-rose-300'
                            : 'text-[#E5C158]'
                      }`}
                    >
                      {tot}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 rounded-xl border border-white/10 bg-[#080C17]/80 p-3 text-xs leading-relaxed text-[#CFC9BC]">
            <strong className="text-[#E5C158]">What These Numbers Mean: </strong>
            {deduceAshtakavargaStory(chart, ashtakavarga)}
          </p>
        </div>

        {/* Kundli Milan (36-Point Ashtakoota) */}
        <div className="celestial-glass rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-[#E5C158]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Kundli Milan (Ashtakoota)
              </h2>
            </div>
            <div className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 font-data text-xs font-semibold text-[#E5C158]">
              {milan.totalPoints} / 36 Gunas
            </div>
          </div>

          {/* Partner Form */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="block text-[10px] text-[#A8B0C2]">Load Profile</label>
              <select
                value=""
                onChange={(e) => {
                  const found = profiles.find((p) => p.id === e.target.value);
                  if (found) setPartnerInput(found);
                }}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#090E1B] px-2 text-xs text-[#F4F1EA]"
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
              <label className="block text-[10px] text-[#A8B0C2]">Partner Name</label>
              <input
                type="text"
                value={partnerInput.name}
                onChange={(e) => setPartnerInput({ ...partnerInput, name: e.target.value })}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#090E1B] px-2.5 text-xs text-[#F4F1EA]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#A8B0C2]">Birth Date</label>
              <input
                type="date"
                value={partnerInput.date}
                onChange={(e) => setPartnerInput({ ...partnerInput, date: e.target.value })}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#090E1B] px-2 font-data text-xs text-[#F4F1EA]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#A8B0C2]">Time &amp; Place</label>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="time"
                  value={partnerInput.time}
                  onChange={(e) => setPartnerInput({ ...partnerInput, time: e.target.value })}
                  className="min-h-[38px] w-24 rounded-lg border border-white/15 bg-[#090E1B] px-2 font-data text-xs text-[#F4F1EA]"
                />
                <div className="flex-1">
                  <LocationSearchField
                    compact
                    value={partnerInput.city}
                    date={partnerInput.date}
                    time={partnerInput.time}
                    placeholder="City..."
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
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-[#E5C158]">{milan.verdict}</span>
            <span className="text-[#A8B0C2]">
              Mangal Dosha: {chart.input.name} (
              <strong className={milan.mangalDoshaA.hasDosha ? 'text-rose-300' : 'text-emerald-300'}>
                {milan.mangalDoshaA.hasDosha ? 'Yes' : 'No'}
              </strong>
              ) · {partnerInput.name} (
              <strong className={milan.mangalDoshaB.hasDosha ? 'text-rose-300' : 'text-emerald-300'}>
                {milan.mangalDoshaB.hasDosha ? 'Yes' : 'No'}
              </strong>
              )
            </span>
          </div>

          {/* 8 Kootas Table */}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] text-[#8E96AA] uppercase">
                  <th className="py-2 pr-3">Koota</th>
                  <th className="py-2 pr-3">{chart.input.name}</th>
                  <th className="py-2 pr-3">{partnerInput.name}</th>
                  <th className="py-2 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {milan.kootas.map((k) => (
                  <tr key={k.name}>
                    <td className="py-2 pr-3 font-medium text-[#F4F1EA]">{k.name}</td>
                    <td className="py-2 pr-3 text-[#CFC9BC]">{k.personA}</td>
                    <td className="py-2 pr-3 text-[#CFC9BC]">{k.personB}</td>
                    <td className="font-data py-2 text-right text-[#E5C158]">
                      {k.points} / {k.maxPoints}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleRunMilanReading}
              disabled={loadingMilan}
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#070A12] hover:bg-[#E5C158] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loadingMilan ? 'Analyzing Compatibility...' : 'AI Kundli Milan Reading'}
            </button>
          </div>

          {milanError && (
            <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {milanError}
            </p>
          )}

          {milanReading && (
            <div className="mt-4 rounded-xl border border-[#D4AF37]/30 bg-[#080C17]/90 p-4">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-data text-[11px] text-[#E5C158]">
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
                  className="cursor-pointer rounded-lg border border-[#D4AF37]/40 px-2.5 py-1 text-[11px] text-[#E5C158] hover:bg-[#D4AF37]/15"
                >
                  Save to Journal
                </button>
              </div>
              <MarkdownRenderer content={milanReading.content} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
