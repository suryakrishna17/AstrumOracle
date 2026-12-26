import type { DivisionalChart } from '../../shared/types';

export type KundliStyle = 'north' | 'south';

const SHORT_NAMES: Record<string, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mercury: 'Me',
  Venus: 'Ve',
  Mars: 'Ma',
  Jupiter: 'Ju',
  Saturn: 'Sa',
  Uranus: 'Ur',
  Neptune: 'Ne',
  Pluto: 'Pl',
  'Rahu / North Node': 'Ra',
  'Ketu / South Node': 'Ke',
};

const SOUTH_SIGN_COORDS: Record<number, { col: number; row: number; abbr: string }> = {
  11: { col: 0, row: 0, abbr: 'Pi' },
  0: { col: 1, row: 0, abbr: 'Ar' },
  1: { col: 2, row: 0, abbr: 'Ta' },
  2: { col: 3, row: 0, abbr: 'Ge' },
  3: { col: 3, row: 1, abbr: 'Ca' },
  4: { col: 3, row: 2, abbr: 'Le' },
  5: { col: 3, row: 3, abbr: 'Vi' },
  6: { col: 2, row: 3, abbr: 'Li' },
  7: { col: 1, row: 3, abbr: 'Sc' },
  8: { col: 0, row: 3, abbr: 'Sg' },
  9: { col: 0, row: 2, abbr: 'Cp' },
  10: { col: 0, row: 1, abbr: 'Aq' },
};

const NORTH_HOUSE_CENTERS: Array<{ house: number; x: number; y: number; signY: number }> = [
  { house: 1, x: 200, y: 105, signY: 56 },
  { house: 2, x: 105, y: 56, signY: 28 },
  { house: 3, x: 52, y: 105, signY: 75 },
  { house: 4, x: 105, y: 200, signY: 162 },
  { house: 5, x: 52, y: 295, signY: 264 },
  { house: 6, x: 105, y: 348, signY: 374 },
  { house: 7, x: 200, y: 295, signY: 344 },
  { house: 8, x: 295, y: 348, signY: 374 },
  { house: 9, x: 348, y: 295, signY: 264 },
  { house: 10, x: 295, y: 200, signY: 162 },
  { house: 11, x: 348, y: 105, signY: 75 },
  { house: 12, x: 295, y: 56, signY: 28 },
];

function formatPlanetTag(planet: string, retrograde: boolean): string {
  const short = SHORT_NAMES[planet] ?? planet.slice(0, 2);
  return retrograde && short !== 'Ra' && short !== 'Ke' ? `${short}(R)` : short;
}

function chunkTokens(tokens: string[], perRow: number): string[] {
  const rows: string[] = [];
  for (let i = 0; i < tokens.length; i += perRow) {
    rows.push(tokens.slice(i, i + perRow).join(' '));
  }
  return rows;
}

interface Props {
  chart: DivisionalChart;
  styleMode: KundliStyle;
  showOuterPlanets?: boolean;
}

export function KundliChartSvg({
  chart,
  styleMode,
  showOuterPlanets = false,
}: Props) {
  const visiblePlacements = showOuterPlanets
    ? chart.placements
    : chart.placements.filter(
        (p) => !['Uranus', 'Neptune', 'Pluto'].includes(p.planet),
      );

  if (styleMode === 'north') {
    return (
      <svg
        viewBox="0 0 400 400"
        className="mx-auto w-full max-w-[380px] select-none"
        role="img"
        aria-label={`North Indian ${chart.label}`}
      >
        <defs>
          <linearGradient id="kundliIridStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="50%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#F472B6" />
          </linearGradient>
        </defs>
        <rect
          x="10"
          y="10"
          width="380"
          height="380"
          rx="6"
          fill="rgba(4, 5, 10, 0.96)"
          stroke="url(#kundliIridStroke)"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
        {/* Diagonals */}
        <line x1="10" y1="10" x2="390" y2="390" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
        <line x1="390" y1="10" x2="10" y2="390" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
        {/* Inner Diamond */}
        <polygon
          points="200,10 390,200 200,390 10,200"
          fill="none"
          stroke="url(#kundliIridStroke)"
          strokeOpacity="0.58"
          strokeWidth="1.4"
        />

        {NORTH_HOUSE_CENTERS.map((h) => {
          const signNumber = ((chart.ascendantSignIndex + h.house - 1) % 12) + 1;
          const housePlanets = visiblePlacements
            .filter((p) => p.house === h.house)
            .map((p) => formatPlanetTag(p.planet, p.retrograde));
          const rows = chunkTokens(housePlanets, 3);

          return (
            <g key={h.house}>
              <text
                x={h.x}
                y={h.signY}
                textAnchor="middle"
                fill={h.house === 1 ? '#67E8F9' : 'rgba(192,132,252,0.85)'}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {signNumber}
                {h.house === 1 ? ' · Asc' : ''}
              </text>
              {rows.map((rowText, rIdx) => (
                <text
                  key={rIdx}
                  x={h.x}
                  y={h.y + (rIdx - (rows.length - 1) / 2) * 14}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {rowText}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    );
  }

  // South Indian Square Layout
  const cell = 95;
  return (
    <svg
      viewBox="0 0 400 400"
      className="mx-auto w-full max-w-[380px] select-none"
      role="img"
      aria-label={`South Indian ${chart.label}`}
    >
      <defs>
        <linearGradient id="kundliSouthIrid" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="50%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
      </defs>
      <rect
        x="10"
        y="10"
        width="380"
        height="380"
        rx="6"
        fill="rgba(4, 5, 10, 0.96)"
        stroke="url(#kundliSouthIrid)"
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />

      {/* Center Info Box */}
      <rect
        x={10 + cell}
        y={10 + cell}
        width={cell * 2}
        height={cell * 2}
        fill="rgba(8, 10, 18, 0.86)"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.1"
      />
      <text
        x="200"
        y="188"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="14"
        fontWeight="700"
        fontFamily="Orbitron, sans-serif"
      >
        {chart.division} KUNDLI
      </text>
      <text
        x="200"
        y="210"
        textAnchor="middle"
        fill="#67E8F9"
        fontSize="11"
      >
        {chart.ascendantVedicName} Lagna
      </text>

      {Object.entries(SOUTH_SIGN_COORDS).map(([idxStr, coord]) => {
        const signIdx = Number(idxStr);
        const x = 10 + coord.col * cell;
        const y = 10 + coord.row * cell;
        const isAsc = signIdx === chart.ascendantSignIndex;
        const planets = visiblePlacements
          .filter((p) => p.signIndex === signIdx)
          .map((p) => formatPlanetTag(p.planet, p.retrograde));
        const rows = chunkTokens(planets, 2);

        return (
          <g key={signIdx}>
            <rect
              x={x}
              y={y}
              width={cell}
              height={cell}
              fill={isAsc ? 'rgba(34,211,238,0.1)' : 'none'}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
            {isAsc && (
              <line
                x1={x}
                y1={y + 22}
                x2={x + 22}
                y2={y}
                stroke="#67E8F9"
                strokeWidth="1.5"
              />
            )}
            <text
              x={x + cell - 6}
              y={y + 15}
              textAnchor="end"
              fill={isAsc ? '#67E8F9' : 'rgba(192,132,252,0.72)'}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {isAsc ? `Asc · ${coord.abbr}` : coord.abbr}
            </text>

            {rows.map((rowText, rIdx) => (
              <text
                key={rIdx}
                x={x + cell / 2}
                y={y + 52 + (rIdx - (rows.length - 1) / 2) * 15}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="12"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {rowText}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
