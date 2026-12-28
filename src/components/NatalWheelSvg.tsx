import { useMemo, useState } from 'react';
import type { AstrologyTradition, NatalChart, PlanetPosition } from '../../shared/types';
import { formatDegree, TROPICAL_SIGNS } from '../../shared/astrologyEngine';

const SIGN_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

interface Props {
  chart: NatalChart;
  tradition: AstrologyTradition;
  selectedPlanet?: string | null;
  onSelectPlanet?: (planet: PlanetPosition | null) => void;
  transitPlanets?: PlanetPosition[] | null;
  showTransits?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function NatalWheelSvg({
  chart,
  tradition,
  selectedPlanet,
  onSelectPlanet,
  transitPlanets = null,
  showTransits = false,
}: Props) {
  const [hoveredPlanet, setHoveredPlanet] = useState<string | null>(null);
  const [hoveredTransit, setHoveredTransit] = useState<PlanetPosition | null>(null);
  const cx = 260;
  const cy = 260;
  const rTransitRing = 240;
  const rOuter = 212;
  const rSignInner = 178;
  const rHouseInner = 100;

  const ascLon =
    tradition === 'western' ? chart.ascendantTropical : chart.ascendantSidereal;

  // Map ecliptic longitude to SVG angle so Ascendant sits at 180 deg (left / eastern horizon)
  const lonToSvgAngle = (lon: number) => 180 - (lon - ascLon);

  const planetNodes = useMemo(() => {
    const sorted = [...chart.planets]
      .map((p) => {
        const lon =
          tradition === 'western' ? p.tropicalLongitude : p.siderealLongitude;
        return { planet: p, lon, angle: lonToSvgAngle(lon) };
      })
      .sort((a, b) => a.lon - b.lon);

    const tiers: number[] = sorted.map(() => 0);
    for (let i = 1; i < sorted.length; i++) {
      if (Math.abs(sorted[i].lon - sorted[i - 1].lon) < 12) {
        tiers[i] = (tiers[i - 1] + 1) % 3;
      }
    }

    return sorted.map((item, idx) => {
      const r = 150 - tiers[idx] * 20;
      const pos = polarToCartesian(cx, cy, r, item.angle);
      const tickStart = polarToCartesian(cx, cy, rSignInner, item.angle);
      const tickEnd = polarToCartesian(cx, cy, rSignInner - 7, item.angle);
      return { ...item, pos, tickStart, tickEnd };
    });
  }, [chart, tradition, ascLon]);

  const transitNodes = useMemo(() => {
    if (!showTransits || !transitPlanets) return [];
    return transitPlanets.slice(0, 8).map((tp) => {
      const lon = tradition === 'western' ? tp.tropicalLongitude : tp.siderealLongitude;
      const angle = lonToSvgAngle(lon);
      const pos = polarToCartesian(cx, cy, rTransitRing - 12, angle);
      const tickInner = polarToCartesian(cx, cy, rOuter, angle);
      const tickOuter = polarToCartesian(cx, cy, rOuter + 6, angle);
      return { planet: tp, pos, tickInner, tickOuter };
    });
  }, [showTransits, transitPlanets, tradition, ascLon]);

  const activeName = hoveredPlanet ?? selectedPlanet;
  const activeNode = planetNodes.find((n) => n.planet.planet === activeName) ?? null;

  return (
    <div className="relative flex flex-col items-center">
      <svg
        viewBox="0 0 520 520"
        className="w-full max-w-[460px] select-none"
        role="img"
        aria-label={`${tradition === 'western' ? 'Western Tropical' : 'Vedic Sidereal'} Natal Chart Wheel for ${chart.input.name}`}
      >
        <defs>
          <radialGradient id="wheelGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(34,211,238,0.14)" />
            <stop offset="62%" stopColor="rgba(168,85,247,0.14)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.92)" />
          </radialGradient>
          <linearGradient id="iridWheelRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="45%" stopColor="#C084FC" />
            <stop offset="75%" stopColor="#F472B6" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>

        {/* Optional Outer Transit Bi-Wheel Ring */}
        {showTransits && (
          <circle
            cx={cx}
            cy={cy}
            r={rTransitRing}
            fill="none"
            stroke="rgba(34,211,238,0.28)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}

        {/* Base cosmic disc */}
        <circle cx={cx} cy={cy} r={rOuter} fill="url(#wheelGlow)" stroke="url(#iridWheelRing)" strokeOpacity="0.7" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r={rSignInner} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={rHouseInner} fill="rgba(2,3,6,0.78)" stroke="rgba(103,232,249,0.32)" strokeWidth="1" />

        {/* 12 Zodiac Sign Sectors */}
        {TROPICAL_SIGNS.map((signName, idx) => {
          const startAngle = lonToSvgAngle(idx * 30);
          const midAngle = lonToSvgAngle(idx * 30 + 15);
          const p1 = polarToCartesian(cx, cy, rSignInner, startAngle);
          const p2 = polarToCartesian(cx, cy, rOuter, startAngle);
          const labelPos = polarToCartesian(cx, cy, (rOuter + rSignInner) / 2, midAngle);
          const cuspInner = polarToCartesian(cx, cy, rHouseInner, startAngle);
          const cuspOuter = polarToCartesian(cx, cy, rSignInner, startAngle);

          return (
            <g key={signName}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1"
              />
              <line
                x1={cuspInner.x}
                y1={cuspInner.y}
                x2={cuspOuter.x}
                y2={cuspOuter.y}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#E2E8F0"
                fontSize="14"
                opacity="0.92"
              >
                {SIGN_GLYPHS[idx]}
              </text>
            </g>
          );
        })}

        {/* Aspect Chords */}
        {chart.aspects.slice(0, 14).map((asp, idx) => {
          const n1 = planetNodes.find((n) => n.planet.planet === asp.planetA);
          const n2 = planetNodes.find((n) => n.planet.planet === asp.planetB);
          if (!n1 || !n2) return null;
          const p1 = polarToCartesian(cx, cy, rHouseInner - 4, n1.angle);
          const p2 = polarToCartesian(cx, cy, rHouseInner - 4, n2.angle);

          const isHighlighted =
            activeName === asp.planetA || activeName === asp.planetB;
          const color =
            asp.harmony === 'harmonious'
              ? '#22D3EE'
              : asp.harmony === 'challenging'
                ? '#F472B6'
                : '#C084FC';

          return (
            <line
              key={`${asp.planetA}-${asp.planetB}-${idx}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={color}
              strokeWidth={isHighlighted ? 1.8 : 0.9}
              opacity={activeName ? (isHighlighted ? 0.9 : 0.12) : 0.35}
            />
          );
        })}

        {/* Ascendant / Descendant Horizon Line */}
        <line
          x1={cx - rOuter}
          y1={cy}
          x2={cx + rOuter}
          y2={cy}
          stroke="rgba(103,232,249,0.5)"
          strokeWidth="1.2"
          strokeDasharray="5 4"
        />
        <text x={cx - rHouseInner + 8} y={cy - 7} textAnchor="start" fill="#67E8F9" fontSize="9.5" fontWeight="600">
          ASC
        </text>
        <text x={cx + rHouseInner - 8} y={cy - 7} textAnchor="end" fill="#94A3B8" fontSize="9.5" fontWeight="600">
          DSC
        </text>

        {/* Midheaven marker (Western) */}
        {(() => {
          const mcAngle = lonToSvgAngle(
            tradition === 'western'
              ? chart.midheavenTropical
              : (chart.midheavenTropical - chart.ayanamsa + 360) % 360,
          );
          const mcOuter = polarToCartesian(cx, cy, rOuter, mcAngle);
          const mcInner = polarToCartesian(cx, cy, rHouseInner, mcAngle);
          return (
            <line
              x1={mcInner.x}
              y1={mcInner.y}
              x2={mcOuter.x}
              y2={mcOuter.y}
              stroke="rgba(192,132,252,0.55)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
          );
        })()}

        {/* Center Reticle */}
        <circle cx={cx} cy={cy} r="30" fill="rgba(4,5,10,0.94)" stroke="url(#iridWheelRing)" strokeOpacity="0.55" />
        <text
          x={cx}
          y={cy - 3}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9"
          fontWeight="700"
          letterSpacing="1.6"
        >
          {tradition === 'western' ? 'TROPICAL' : 'SIDEREAL'}
        </text>
        <text x={cx} y={cy + 11} textAnchor="middle" fill="#67E8F9" fontSize="8">
          {showTransits ? 'BI-WHEEL' : tradition === 'western' ? 'WHOLE SIGN' : 'LAHIRI'}
        </text>

        {/* Natal Planet Glyphs */}
        {planetNodes.map(({ planet, pos, tickStart, tickEnd }) => {
          const isSelected = activeName === planet.planet;
          return (
            <g
              key={planet.planet}
              className="cursor-pointer"
              onMouseEnter={() => {
                setHoveredTransit(null);
                setHoveredPlanet(planet.planet);
              }}
              onMouseLeave={() => setHoveredPlanet(null)}
              onClick={() =>
                onSelectPlanet?.(
                  selectedPlanet === planet.planet ? null : planet,
                )
              }
            >
              <line
                x1={tickStart.x}
                y1={tickStart.y}
                x2={tickEnd.x}
                y2={tickEnd.y}
                stroke={isSelected ? '#67E8F9' : 'rgba(255,255,255,0.45)'}
                strokeWidth={isSelected ? 2 : 1}
              />
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 13 : 11}
                fill={isSelected ? 'rgba(34,211,238,0.25)' : 'rgba(4,5,10,0.95)'}
                stroke={isSelected ? '#67E8F9' : 'rgba(255,255,255,0.28)'}
                strokeWidth={isSelected ? 1.5 : 1}
              />
              <text
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isSelected ? '#A5F3FC' : '#FFFFFF'}
                fontSize="11.5"
              >
                {planet.symbol}
              </text>
            </g>
          );
        })}

        {/* Outer Sky Transit Planet Glyphs */}
        {transitNodes.map(({ planet, pos, tickInner, tickOuter }) => (
          <g
            key={`transit-${planet.planet}`}
            className="cursor-pointer"
            onMouseEnter={() => setHoveredTransit(planet)}
            onMouseLeave={() => setHoveredTransit(null)}
          >
            <line
              x1={tickInner.x}
              y1={tickInner.y}
              x2={tickOuter.x}
              y2={tickOuter.y}
              stroke="#22D3EE"
              strokeWidth="1.2"
            />
            <circle
              cx={pos.x}
              cy={pos.y}
              r={10}
              fill="rgba(8, 12, 24, 0.96)"
              stroke="#22D3EE"
              strokeWidth="1.2"
            />
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#67E8F9"
              fontSize="10.5"
            >
              {planet.symbol}
            </text>
          </g>
        ))}
      </svg>

      {/* Active Planet / Transit Inspection Readout */}
      <div className="mt-2 min-h-[2.5rem] text-center text-xs text-[#C7CDD8]">
        {hoveredTransit ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-cyan-400/45 bg-black/95 px-3.5 py-1.5">
            <span className="font-data text-[10px] font-bold text-[#22D3EE] uppercase">
              Transit
            </span>
            <span className="font-semibold text-white">
              {hoveredTransit.symbol} {hoveredTransit.planet}
            </span>
            <span>
              {tradition === 'western'
                ? `${hoveredTransit.tropicalSign} ${formatDegree(hoveredTransit.tropicalDegree)}`
                : `${hoveredTransit.siderealSign} ${formatDegree(hoveredTransit.siderealDegree)}`}
            </span>
            <span className="text-[#94A3B8]">
              Natal H{tradition === 'western' ? hoveredTransit.houseWestern : hoveredTransit.houseVedic}
            </span>
          </div>
        ) : activeNode ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-cyan-400/35 bg-black/90 px-3.5 py-1.5">
            <span className="font-semibold text-[#67E8F9]">
              {activeNode.planet.symbol} {activeNode.planet.planet}
            </span>
            <span>
              {tradition === 'western'
                ? `${activeNode.planet.tropicalSign} ${formatDegree(activeNode.planet.tropicalDegree)}`
                : `${activeNode.planet.siderealSign} (${activeNode.planet.vedicSignName}) ${formatDegree(activeNode.planet.siderealDegree)}`}
            </span>
            <span className="text-[#94A3B8]">
              House {tradition === 'western' ? activeNode.planet.houseWestern : activeNode.planet.houseVedic}
            </span>
            {tradition === 'vedic' && (
              <span className="text-[#C084FC]">
                {activeNode.planet.nakshatra} P{activeNode.planet.nakshatraPada}
              </span>
            )}
            {activeNode.planet.retrograde && (
              <span className="rounded bg-pink-500/20 px-1.5 py-0.5 text-[10px] text-pink-300">
                Rx
              </span>
            )}
          </div>
        ) : (
          <span className="text-[#8E96AA]">
            Hover or click any natal or outer-ring transit glyph to inspect degrees &amp; aspects
          </span>
        )}
      </div>
    </div>
  );
}
