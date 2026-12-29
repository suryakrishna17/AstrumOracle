import { useMemo } from 'react';
import { Activity, Clock, ShieldAlert, Sparkles } from 'lucide-react';
import { computeCosmicPulse } from '../../shared/chartDeduction';
import type { AstrologyTradition, NatalChart } from '../../shared/types';

interface Props {
  chart: NatalChart;
  tradition: AstrologyTradition;
}

const RING_COLORS: Record<string, { stroke: string; text: string; badge: string }> = {
  career: {
    stroke: '#22D3EE',
    text: 'text-[#67E8F9]',
    badge: 'border-cyan-400/35 bg-cyan-500/15 text-[#67E8F9]',
  },
  love: {
    stroke: '#F472B6',
    text: 'text-[#F472B6]',
    badge: 'border-pink-400/35 bg-pink-500/15 text-pink-300',
  },
  money: {
    stroke: '#A855F7',
    text: 'text-[#C084FC]',
    badge: 'border-purple-400/35 bg-purple-500/15 text-[#C084FC]',
  },
  focus: {
    stroke: '#FBBF24',
    text: 'text-amber-300',
    badge: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  },
};

export function CosmicPulseCard({ chart, tradition }: Props) {
  const pulse = useMemo(
    () => computeCosmicPulse(chart, tradition),
    [chart, tradition],
  );

  const radius = 26;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="celestial-glass-gold rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-[#67E8F9]">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
                Live Cosmic Life Pulse
              </h3>
              <span className="font-data rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                {pulse.overallScore}% Alignment
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#CBD2E0]">{pulse.headline}</p>
          </div>
        </div>

        <span className="font-data text-[10px] text-[#C084FC]">
          {pulse.cosmicSignature}
        </span>
      </div>

      {/* 4 Animated Iridescent Radial Gauges */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pulse.areas.map((area) => {
          const palette = RING_COLORS[area.id] ?? RING_COLORS.career;
          const offset = circumference - (area.score / 100) * circumference;
          return (
            <div
              key={area.id}
              className="pulse-gauge-card flex flex-col justify-between rounded-xl border border-white/12 bg-black/80 p-3.5 transition-all duration-200 hover:border-white/30"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke={palette.stroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className="font-display absolute text-xs font-bold text-white">
                    {area.score}%
                  </span>
                </div>

                <div className="text-right">
                  <p className="text-xs font-semibold text-white">{area.label}</p>
                  <span
                    className={`mt-1 inline-block rounded border px-2 py-0.5 font-data text-[10px] uppercase ${palette.badge}`}
                  >
                    {area.status}
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-[11px] leading-snug text-[#CBD2E0]">
                {area.insight}
              </p>
            </div>
          );
        })}
      </div>

      {/* Mission Timing Bar */}
      <div className="mt-3.5 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-lg border border-cyan-400/25 bg-black/75 px-3 py-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[#67E8F9]" />
          <span className="text-[#CBD2E0]">
            Peak Window (Abhijit): <strong className="font-data text-white">{pulse.peakWindow}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-pink-400/25 bg-black/75 px-3 py-2">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-pink-300" />
          <span className="text-[#CBD2E0]">
            Slow Down (Rahu Kaal): <strong className="font-data text-white">{pulse.cautionWindow}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-purple-400/25 bg-black/75 px-3 py-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#C084FC]" />
          <span className="text-[#CBD2E0]">
            Lunar Tara Day: <strong className="font-data text-white">{pulse.taraLabel}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
