import { useEffect, useMemo, useState } from 'react';
import { Calendar, Compass, Hash, HeartHandshake, Sparkles } from 'lucide-react';
import {
  NUMBER_ARCHETYPES,
  analyzeNameVibration,
  calculateNumerologyProfile,
} from '../../shared/numerologyEngine';
import type {
  NatalChart,
  OracleReadingRequest,
  OracleReadingResponse,
} from '../../shared/types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Props {
  chart: NatalChart;
  onCallOracle: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
  ) => Promise<OracleReadingResponse>;
  onSaveToJournal: (
    mode: 'numerology',
    response: OracleReadingResponse,
    customTitle?: string,
  ) => void;
}

const LO_SHU_GRID: Array<[number, number, number]> = [
  [4, 9, 2],
  [3, 5, 7],
  [8, 1, 6],
];

export function NumerologyTab({ chart, onCallOracle, onSaveToJournal }: Props) {
  const profile = useMemo(
    () => calculateNumerologyProfile(chart.input),
    [chart.input],
  );

  const [testName, setTestName] = useState(chart.input.name);
  const testedVibration = useMemo(
    () => analyzeNameVibration(testName, profile.driverNumber, profile.lifePathRoot),
    [testName, profile.driverNumber, profile.lifePathRoot],
  );

  const [selectedDigit, setSelectedDigit] = useState<number>(profile.driverNumber);
  const [aiReading, setAiReading] = useState<OracleReadingResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setTestName(chart.input.name);
    setSelectedDigit(profile.driverNumber);
    setAiReading(null);
    setAiError(null);
  }, [chart.input.name, chart.utcIso, profile.driverNumber]);

  const activeArchetype = NUMBER_ARCHETYPES[selectedDigit] ?? NUMBER_ARCHETYPES[1];

  async function handleRunAiReading() {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await onCallOracle({
        mode: 'numerology',
        tradition: 'vedic',
        chart,
      });
      setAiReading(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Numerology AI reading failed.');
    } finally {
      setLoadingAi(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top 4 Core Numbers Hero Cards */}
      <section className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="celestial-glass-gold flex flex-col justify-between rounded-xl p-5">
          <div>
            <span className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
              Driver / Mulank (Birth Day)
            </span>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-3xl font-extrabold text-white">
                {profile.driverNumber}
              </span>
              <span className="font-data text-xs text-[#C084FC]">
                Ruled by {profile.driverRuler}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#CBD2E0]">
            {profile.driverTrait}
          </p>
        </div>

        <div className="celestial-glass-gold flex flex-col justify-between rounded-xl p-5">
          <div>
            <span className="font-data text-[10px] font-semibold tracking-wider text-[#C084FC] uppercase">
              Life Path / Bhagyank
            </span>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-3xl font-extrabold text-white">
                {profile.lifePathNumber}
              </span>
              <span className="font-data text-xs text-[#67E8F9]">
                Ruled by {profile.lifePathRuler}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#CBD2E0]">
            {profile.lifePathStory}
          </p>
        </div>

        <div className="celestial-glass-gold flex flex-col justify-between rounded-xl p-5">
          <div>
            <span className="font-data text-[10px] font-semibold tracking-wider text-[#F472B6] uppercase">
              Chaldean Name Number
            </span>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-3xl font-extrabold text-white">
                {profile.nameAnalysis.chaldeanCompound}/{profile.nameAnalysis.chaldeanRoot}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-data text-[10px] ${
                  profile.nameAnalysis.harmonyVerdict === 'Strong Harmony'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : profile.nameAnalysis.harmonyVerdict === 'Needs Adjustment'
                      ? 'bg-pink-500/20 text-pink-300'
                      : 'bg-white/10 text-[#CBD2E0]'
                }`}
              >
                {profile.nameAnalysis.harmonyVerdict}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#CBD2E0]">
            Pythagorean Expr: <strong className="text-white">{profile.nameAnalysis.pythagoreanExpression}</strong> ·
            Soul Urge: <strong className="text-white">{profile.nameAnalysis.soulUrge}</strong> ·
            Outer Vibe: <strong className="text-white">{profile.nameAnalysis.personality}</strong>
          </p>
        </div>

        <div className="celestial-glass-gold flex flex-col justify-between rounded-xl p-5">
          <div>
            <span className="font-data text-[10px] font-semibold tracking-wider text-[#67E8F9] uppercase">
              Active Timing Cycle
            </span>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-display text-3xl font-extrabold text-white">
                Year {profile.personalYear}
              </span>
              <span className="font-data text-xs text-[#C084FC]">
                Month {profile.personalMonth} · Day {profile.personalDay}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#CBD2E0]">
            {profile.personalYearSummary}
          </p>
        </div>
      </section>

      {/* Main Split: Lo Shu 3x3 Grid & Remedies + Life Guidance & Name Tester */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Lo Shu Grid & Planes */}
        <section className="min-w-0 space-y-6 lg:col-span-5">
          <div className="celestial-glass rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-[#67E8F9]" />
                <h2 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                  Vedic Lo Shu Grid
                </h2>
              </div>
              <span className="font-data text-[11px] text-[#9BA3B8]">
                Click any number to inspect
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {LO_SHU_GRID.flat().map((digit) => {
                const count = profile.loShuCounts[digit] ?? 0;
                const isSelected = selectedDigit === digit;
                const present = count > 0;
                return (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => setSelectedDigit(digit)}
                    className={`flex min-h-[82px] cursor-pointer flex-col items-center justify-center rounded-xl border p-2 transition-colors ${
                      isSelected
                        ? 'border-white bg-white text-black'
                        : present
                          ? 'border-cyan-400/45 bg-cyan-500/10 text-white hover:border-cyan-300'
                          : 'border-white/10 bg-black/75 text-[#64748B] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <span className="font-display text-xl font-bold">
                      {present ? String(digit).repeat(Math.min(count, 4)) : digit}
                    </span>
                    <span
                      className={`font-data mt-1 text-[10px] ${
                        isSelected
                          ? 'text-black/75'
                          : present
                            ? 'text-[#67E8F9]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {present ? `${count}× present` : 'missing'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Digit Plain Meaning */}
            <div className="mt-4 rounded-lg border border-cyan-400/25 bg-black/80 p-3.5 text-xs leading-relaxed text-[#CBD2E0]">
              <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                Number {selectedDigit} ({activeArchetype.ruler}) · {activeArchetype.archetype}
              </p>
              <p className="mt-1">{activeArchetype.driverTrait}</p>
              {(profile.loShuCounts[selectedDigit] ?? 0) === 0 && (
                <p className="mt-2 border-t border-white/10 pt-2 text-[11px] text-pink-200">
                  <strong>Missing in your birth date:</strong> {activeArchetype.missingImpact}{' '}
                  <strong className="text-cyan-300">Tip:</strong> {activeArchetype.missingRemedy}
                </p>
              )}
            </div>

            {/* Completed Planes */}
            <div className="mt-4">
              <h3 className="font-data text-[11px] font-semibold tracking-wider text-[#C084FC] uppercase">
                Lo Shu Arrows &amp; Planes
              </h3>
              <div className="mt-2 space-y-1.5 text-xs">
                {profile.planes.map((plane) => (
                  <div
                    key={plane.name}
                    className={`rounded-lg border px-3 py-2 ${
                      plane.complete
                        ? 'border-purple-400/45 bg-purple-500/15 text-white'
                        : 'border-white/10 bg-black/70 text-[#9BA3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {plane.name} ({plane.digits.join('–')})
                      </span>
                      <span
                        className={`font-data text-[10px] ${
                          plane.complete ? 'text-cyan-300' : 'text-[#64748B]'
                        }`}
                      >
                        {plane.complete ? 'Active' : 'Incomplete'}
                      </span>
                    </div>
                    {plane.complete && (
                      <p className="mt-1 text-[11px] text-[#CBD2E0]">{plane.meaning}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Lucky Numbers, Colors & Days */}
          <div className="celestial-glass rounded-xl p-5 text-xs">
            <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
              Harmony &amp; Lucky Alignment
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-white/10 bg-black/75 p-3">
                <span className="font-data text-[10px] text-[#67E8F9] uppercase">
                  Friendly Numbers
                </span>
                <p className="font-data mt-1 text-sm font-semibold text-white">
                  {profile.compatibility.friendly.join(', ')}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/75 p-3">
                <span className="font-data text-[10px] text-pink-300 uppercase">
                  Cautious Numbers
                </span>
                <p className="font-data mt-1 text-sm font-semibold text-white">
                  {profile.compatibility.avoid.length > 0
                    ? profile.compatibility.avoid.join(', ')
                    : 'None'}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/75 p-3">
                <span className="font-data text-[10px] text-[#C084FC] uppercase">
                  Best Days
                </span>
                <p className="mt-1 text-[#CBD2E0]">
                  {profile.compatibility.luckyDays.join(' · ')}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/75 p-3">
                <span className="font-data text-[10px] text-[#67E8F9] uppercase">
                  Lucky Colors
                </span>
                <p className="mt-1 text-[#CBD2E0]">
                  {profile.compatibility.luckyColors.join(' · ')}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Plain-English Life Areas, Name Tester, 12-Month Calendar & AI Reading */}
        <section className="min-w-0 space-y-6 lg:col-span-7">
          <div className="celestial-glass rounded-xl p-5">
            <div className="flex items-center gap-2 border-b border-white/15 pb-3">
              <Compass className="h-4 w-4 text-[#67E8F9]" />
              <h2 className="font-display text-base font-semibold tracking-wider text-white uppercase">
                Plain-English Numerology Insights
              </h2>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
              <div className="rounded-lg border border-white/15 bg-black/80 p-3.5">
                <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                  Career &amp; Job Direction
                </p>
                <p className="mt-1.5 leading-relaxed text-[#CBD2E0]">
                  {profile.lifeGuidance.careerAndJob}
                </p>
              </div>
              <div className="rounded-lg border border-white/15 bg-black/80 p-3.5">
                <p className="font-data text-[10px] font-semibold text-[#F472B6] uppercase">
                  Love &amp; Relationships
                </p>
                <p className="mt-1.5 leading-relaxed text-[#CBD2E0]">
                  {profile.lifeGuidance.loveAndRelationships}
                </p>
              </div>
              <div className="rounded-lg border border-white/15 bg-black/80 p-3.5">
                <p className="font-data text-[10px] font-semibold text-[#C084FC] uppercase">
                  Education &amp; Learning
                </p>
                <p className="mt-1.5 leading-relaxed text-[#CBD2E0]">
                  {profile.lifeGuidance.educationAndSkills}
                </p>
              </div>
              <div className="rounded-lg border border-white/15 bg-black/80 p-3.5">
                <p className="font-data text-[10px] font-semibold text-[#67E8F9] uppercase">
                  Money &amp; Decisions
                </p>
                <p className="mt-1.5 leading-relaxed text-[#CBD2E0]">
                  {profile.lifeGuidance.moneyAndDecisions}
                </p>
              </div>
            </div>

            {profile.missingNumbers.length > 0 && (
              <div className="mt-4 rounded-lg border border-pink-400/25 bg-pink-500/10 p-3.5 text-xs">
                <p className="font-data text-[10px] font-semibold text-pink-300 uppercase">
                  Missing Lo Shu Numbers &amp; Simple Habits
                </p>
                <div className="mt-2 space-y-1.5 text-[#CBD2E0]">
                  {profile.missingNumbers.map((m) => (
                    <p key={m.digit}>
                      <strong className="text-white">Missing {m.digit}:</strong> {m.impact}{' '}
                      <span className="text-[#67E8F9]">Tip: {m.practicalRemedy}</span>
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Name & Brand Spelling Tester */}
          <div className="celestial-glass rounded-xl p-5">
            <div className="flex items-center gap-2 border-b border-white/15 pb-3">
              <HeartHandshake className="h-4 w-4 text-[#C084FC]" />
              <div>
                <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                  Chaldean &amp; Pythagorean Name Vibration Tester
                </h3>
                <p className="text-[11px] text-[#9BA3B8]">
                  Test spelling variations, business/brand names, or compatibility with your birth numbers
                </p>
              </div>
            </div>

            <div className="mt-3">
              <label className="sr-only" htmlFor="name-tester-input">
                Name or spelling to test
              </label>
              <input
                id="name-tester-input"
                type="text"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="Type any name, spelling variation, or business name..."
                className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            <div className="mt-3 rounded-lg border border-cyan-400/25 bg-black/80 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  Chaldean: <strong className="text-[#67E8F9]">{testedVibration.chaldeanCompound}/{testedVibration.chaldeanRoot}</strong> ·
                  Pythagorean: <strong className="text-[#C084FC]">{testedVibration.pythagoreanExpression}</strong>
                </span>
                <span className="font-data text-[11px] text-[#67E8F9]">
                  {testedVibration.harmonyVerdict}
                </span>
              </div>
              <p className="mt-1.5 text-[#CBD2E0]">{testedVibration.harmonyNote}</p>
            </div>
          </div>

          {/* 12-Month Personal Year Timeline */}
          <div className="celestial-glass rounded-xl p-5">
            <div className="flex items-center gap-2 border-b border-white/15 pb-3">
              <Calendar className="h-4 w-4 text-[#67E8F9]" />
              <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                12-Month Personal Cycle Roadmap
              </h3>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 text-xs">
              {profile.monthByMonth.map((m, idx) => (
                <div
                  key={m.monthLabel}
                  className={`rounded-lg border p-2.5 ${
                    idx === 0
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-white'
                      : 'border-white/10 bg-black/75 text-[#CBD2E0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-data text-[11px] font-semibold text-[#67E8F9]">
                      {m.monthLabel}
                    </span>
                    <span className="font-display text-xs font-bold text-white">
                      #{m.number}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#A3ACBE]">{m.theme}</p>
                </div>
              ))}
            </div>
          </div>

          {/* AI Numerology Reading */}
          <div className="celestial-glass rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                  AI Astrology + Numerology Deep Reading
                </h3>
                <p className="mt-0.5 text-[11px] text-[#9BA3B8]">
                  Combines your Mulank, Bhagyank, Lo Shu Grid, Chaldean Name, and Personal Year with your natal chart
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunAiReading}
                disabled={loadingAi}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-white px-4 font-display text-xs font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {loadingAi ? 'Synthesizing...' : 'Run AI Numerology'}
              </button>
            </div>

            {aiError && (
              <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {aiError}
              </p>
            )}

            {aiReading && (
              <div className="mt-4 rounded-lg border border-cyan-400/35 bg-black/90 p-4">
                <div className="mb-2 flex items-center justify-between border-b border-white/15 pb-2">
                  <span className="font-data text-[11px] text-[#67E8F9]">
                    {aiReading.modelUsed}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveToJournal(
                        'numerology',
                        aiReading,
                        `Numerology: ${profile.name} (Driver ${profile.driverNumber} / Path ${profile.lifePathNumber})`,
                      )
                    }
                    className="cursor-pointer rounded-lg border border-white/25 px-2.5 py-1 text-[11px] text-white hover:border-cyan-400 hover:text-cyan-300"
                  >
                    Save to Journal
                  </button>
                </div>
                <MarkdownRenderer content={aiReading.content} />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
