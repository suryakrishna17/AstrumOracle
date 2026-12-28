import type { ReactNode } from 'react';
import type { DrawnTarotCard, TarotArcana, ZodiacElement } from '../../shared/types';
import { AstroidEmblem } from './IridescentCta';

const ELEMENT_PALETTES: Record<
  ZodiacElement,
  { accent: string; glow: string; badge: string }
> = {
  Fire: {
    accent: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.24)',
    badge: 'text-amber-300 border-amber-400/35 bg-amber-400/10',
  },
  Water: {
    accent: '#22D3EE',
    glow: 'rgba(34, 211, 238, 0.26)',
    badge: 'text-cyan-300 border-cyan-400/35 bg-cyan-400/10',
  },
  Air: {
    accent: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.26)',
    badge: 'text-purple-300 border-purple-400/35 bg-purple-400/10',
  },
  Earth: {
    accent: '#F472B6',
    glow: 'rgba(244, 114, 182, 0.24)',
    badge: 'text-pink-300 border-pink-400/35 bg-pink-400/10',
  },
};

function renderMajorArcanaMotif(number: number, accent: string): ReactNode {
  switch (number) {
    case 0: // The Fool — horizon leap & rising sun
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <circle cx="75" cy="48" r="10" />
          <path d="M24 94 L56 94 L62 104" />
          <path d="M40 78 Q56 58 72 72" strokeDasharray="3 2" />
        </g>
      );
    case 1: // The Magician — infinity & sword/wand axis
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <path d="M42 46 C42 38, 56 38, 60 46 C64 54, 78 54, 78 46 C78 38, 64 38, 60 46 C56 54, 42 54, 42 46 Z" />
          <line x1="60" y1="58" x2="60" y2="100" />
          <circle cx="38" cy="78" r="3" fill={accent} />
          <circle cx="82" cy="78" r="3" fill={accent} />
        </g>
      );
    case 2: // The High Priestess — twin pillars & crescent veil
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <rect x="34" y="44" width="10" height="54" />
          <rect x="76" y="44" width="10" height="54" />
          <path d="M64 58 A14 14 0 1 0 64 86 A10 10 0 1 1 64 58 Z" fill={accent} fillOpacity="0.25" />
        </g>
      );
    case 3: // The Empress — Venus emblem & crown
      return (
        <g stroke={accent} fill="none" strokeWidth="1.6">
          <circle cx="60" cy="64" r="15" />
          <line x1="60" y1="79" x2="60" y2="100" />
          <line x1="48" y1="90" x2="72" y2="90" />
          <path d="M44 45 L52 38 L60 44 L68 38 L76 45" />
        </g>
      );
    case 4: // The Emperor — Aries crown & structured throne
      return (
        <g stroke={accent} fill="none" strokeWidth="1.6">
          <rect x="40" y="54" width="40" height="40" rx="2" />
          <path d="M46 48 Q46 36 56 44 Q60 48 60 54 Q60 48 64 44 Q74 36 74 48" />
          <line x1="60" y1="54" x2="60" y2="94" />
        </g>
      );
    case 5: // The Hierophant — triple key / cross
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <line x1="60" y1="38" x2="60" y2="100" />
          <line x1="48" y1="48" x2="72" y2="48" />
          <line x1="42" y1="60" x2="78" y2="60" />
          <line x1="48" y1="74" x2="72" y2="74" />
        </g>
      );
    case 6: // The Lovers — twin union rings & flame
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <circle cx="51" cy="74" r="16" />
          <circle cx="69" cy="74" r="16" />
          <polygon points="60,36 67,50 53,50" fill={accent} fillOpacity="0.25" />
        </g>
      );
    case 7: // The Chariot — winged wheel & solar shield
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <rect x="42" y="50" width="36" height="36" rx="4" />
          <circle cx="60" cy="68" r="10" />
          <path d="M26 64 L42 60 M28 72 L42 70 M94 64 L78 60 M92 72 L78 70" />
        </g>
      );
    case 8: // Strength — lemniscate crown & solar arc
      return (
        <g stroke={accent} fill="none" strokeWidth="1.6">
          <path d="M44 46 C44 38, 56 38, 60 46 C64 54, 76 54, 76 46 C76 38, 64 38, 60 46 C56 54, 44 54, 44 46 Z" />
          <circle cx="60" cy="76" r="16" />
          <polygon points="60,64 70,84 50,84" />
        </g>
      );
    case 9: // The Hermit — lantern hexagram
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <polygon points="60,40 78,66 60,96 42,66" />
          <polygon points="60,52 70,70 50,70" fill={accent} fillOpacity="0.3" />
          <polygon points="60,76 70,58 50,58" />
        </g>
      );
    case 10: // Wheel of Fortune — 8-spoked karma wheel
      return (
        <g stroke={accent} fill="none" strokeWidth="1.4">
          <circle cx="60" cy="70" r="24" />
          <circle cx="60" cy="70" r="7" />
          <line x1="60" y1="46" x2="60" y2="94" />
          <line x1="36" y1="70" x2="84" y2="70" />
          <line x1="43" y1="53" x2="77" y2="87" />
          <line x1="77" y1="53" x2="43" y2="87" />
        </g>
      );
    case 11: // Justice — balanced scales & blade
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <line x1="60" y1="38" x2="60" y2="98" />
          <line x1="34" y1="56" x2="86" y2="56" />
          <path d="M34 56 L28 74 L40 74 Z" />
          <path d="M86 56 L80 74 L92 74 Z" />
        </g>
      );
    case 12: // The Hanged Man — inverted halo tau
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <line x1="34" y1="44" x2="86" y2="44" />
          <line x1="60" y1="44" x2="60" y2="82" />
          <circle cx="60" cy="88" r="10" strokeDasharray="2 2" />
        </g>
      );
    case 13: // Death — eclipse & mystic rose dawn
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <path d="M26 88 Q60 66 94 88" />
          <circle cx="60" cy="56" r="14" />
          <circle cx="66" cy="54" r="12" fill="#000" stroke="none" />
        </g>
      );
    case 14: // Temperance — alchemy flowing triangle
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <rect x="44" y="54" width="32" height="32" />
          <polygon points="60,42 78,86 42,86" fill={accent} fillOpacity="0.18" />
          <path d="M40 94 Q60 88 80 94" />
        </g>
      );
    case 15: // The Devil — inverted pentagram
      return (
        <g stroke={accent} fill="none" strokeWidth="1.4">
          <circle cx="60" cy="70" r="22" />
          <polygon points="60,92 46,52 79,76 41,76 74,52" />
        </g>
      );
    case 16: // The Tower — spire & lightning strike
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <rect x="48" y="56" width="24" height="42" />
          <path d="M44 56 L50 48 L60 54 L70 48 L76 56" />
          <polyline points="82,36 62,54 70,58 52,78" strokeWidth="1.8" />
        </g>
      );
    case 17: // The Star — 8-pointed star & water waves
      return (
        <g stroke={accent} fill="none" strokeWidth="1.4">
          <path
            d="M60 36 L63 54 L81 57 L63 60 L60 78 L57 60 L39 57 L57 54 Z"
            fill={accent}
            fillOpacity="0.32"
          />
          <path d="M32 88 Q46 82 60 88 Q74 94 88 88" />
          <path d="M36 96 Q48 91 60 96 Q72 101 84 96" />
        </g>
      );
    case 18: // The Moon — crescent orb & twin towers
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <rect x="32" y="64" width="12" height="32" />
          <rect x="76" y="64" width="12" height="32" />
          <path d="M64 40 A13 13 0 1 0 64 66 A9 9 0 1 1 64 40 Z" fill={accent} fillOpacity="0.3" />
          <path d="M52 96 Q60 76 68 96" />
        </g>
      );
    case 19: // The Sun — 12-ray solar disc
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <circle cx="60" cy="68" r="14" fill={accent} fillOpacity="0.22" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={60 + Math.cos(a) * 18}
                y1={68 + Math.sin(a) * 18}
                x2={60 + Math.cos(a) * 27}
                y2={68 + Math.sin(a) * 27}
              />
            );
          })}
        </g>
      );
    case 20: // Judgement — ascending horn & wings
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <polygon points="60,40 72,72 48,72" />
          <path d="M28 74 Q42 58 54 78 M92 74 Q78 58 66 78" />
          <line x1="60" y1="72" x2="60" y2="98" />
        </g>
      );
    default: // 21 The World — cosmic wreath & 4 anchors
      return (
        <g stroke={accent} fill="none" strokeWidth="1.5">
          <ellipse cx="60" cy="70" rx="18" ry="27" />
          <circle cx="60" cy="70" r="6" fill={accent} fillOpacity="0.35" />
          <circle cx="32" cy="42" r="2.5" fill={accent} />
          <circle cx="88" cy="42" r="2.5" fill={accent} />
          <circle cx="32" cy="98" r="2.5" fill={accent} />
          <circle cx="88" cy="98" r="2.5" fill={accent} />
        </g>
      );
  }
}

function renderMinorSuitMotif(arcana: TarotArcana, accent: string): ReactNode {
  if (arcana === 'Wands') {
    return (
      <g stroke={accent} fill="none" strokeWidth="1.6">
        <line x1="60" y1="42" x2="60" y2="98" />
        <path d="M60 36 C67 45, 68 54, 60 58 C52 54, 53 45, 60 36 Z" fill={accent} fillOpacity="0.28" />
        <line x1="53" y1="70" x2="67" y2="66" />
        <line x1="53" y1="84" x2="67" y2="80" />
      </g>
    );
  }
  if (arcana === 'Cups') {
    return (
      <g stroke={accent} fill="none" strokeWidth="1.6">
        <path d="M44 48 H76 C76 68, 66 74, 60 76 C54 74, 44 68, 44 48 Z" fill={accent} fillOpacity="0.2" />
        <line x1="60" y1="76" x2="60" y2="95" />
        <line x1="48" y1="95" x2="72" y2="95" />
      </g>
    );
  }
  if (arcana === 'Swords') {
    return (
      <g stroke={accent} fill="none" strokeWidth="1.6">
        <polygon points="60,36 64,80 56,80" fill={accent} fillOpacity="0.2" />
        <line x1="46" y1="80" x2="74" y2="80" />
        <line x1="60" y1="80" x2="60" y2="98" />
      </g>
    );
  }
  return (
    <g stroke={accent} fill="none" strokeWidth="1.5">
      <circle cx="60" cy="68" r="22" />
      <polygon points="60,48 74,86 41,62 79,62 46,86" fill={accent} fillOpacity="0.2" />
    </g>
  );
}

function SacredSigil({
  arcana,
  number,
  accent,
}: {
  arcana: TarotArcana;
  number: number;
  accent: string;
}) {
  return (
    <svg viewBox="0 0 120 140" className="h-28 w-24" aria-hidden="true">
      <rect
        x="6"
        y="6"
        width="108"
        height="128"
        rx="8"
        fill="none"
        stroke={accent}
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      <circle
        cx="60"
        cy="70"
        r="36"
        fill="none"
        stroke={accent}
        strokeOpacity="0.22"
        strokeDasharray="2 3"
      />

      {arcana === 'Major'
        ? renderMajorArcanaMotif(number, accent)
        : renderMinorSuitMotif(arcana, accent)}

      <text
        x="60"
        y="124"
        textAnchor="middle"
        fill={accent}
        fontSize="9.5"
        fontFamily="JetBrains Mono, monospace"
        opacity="0.88"
      >
        {arcana === 'Major' ? `ARCANA ${number}` : `${arcana.toUpperCase()} · ${number}`}
      </text>
    </svg>
  );
}

interface Props {
  drawn: DrawnTarotCard;
  revealed: boolean;
  onToggleReveal: () => void;
  onInspect: () => void;
  compact?: boolean;
}

export function TarotCardView({
  drawn,
  revealed,
  onToggleReveal,
  onInspect,
  compact = false,
}: Props) {
  const palette = ELEMENT_PALETTES[drawn.card.element];

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="text-center">
        <p className="font-data text-xs font-medium tracking-wider text-[#67E8F9] uppercase">
          {drawn.positionName}
        </p>
        {!compact && (
          <p className="mt-0.5 max-w-[210px] text-[11px] text-[#9BA3B8]">
            {drawn.positionMeaning}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={revealed ? onInspect : onToggleReveal}
        className={`group perspective-1000 relative cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-xl ${
          compact ? 'h-60 w-40' : 'h-72 w-48'
        }`}
        aria-label={
          revealed
            ? `Inspect ${drawn.card.name} (${drawn.reversed ? 'Reversed' : 'Upright'})`
            : `Reveal ${drawn.positionName} Tarot card`
        }
      >
        <div
          className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
            revealed ? 'rotate-y-180' : ''
          }`}
        >
          {/* Card Back */}
          <div className="backface-hidden celestial-glass-gold absolute inset-0 flex flex-col items-center justify-center rounded-xl p-3.5 transition-colors duration-200 group-hover:border-cyan-300/60">
            <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-white/20 bg-black/95">
              <AstroidEmblem className="h-14 w-14 text-white transition-transform duration-300 group-hover:rotate-90" />
              <span className="font-data mt-3 text-[10px] tracking-[0.22em] text-[#67E8F9] uppercase">
                Tap to Reveal
              </span>
            </div>
          </div>

          {/* Card Front */}
          <div
            className="backface-hidden rotate-y-180 celestial-glass absolute inset-0 flex flex-col items-center justify-between rounded-xl p-3.5 text-center transition-colors duration-200 group-hover:border-cyan-400/50"
            style={{ boxShadow: `0 18px 42px -16px ${palette.glow}` }}
          >
            <div className="flex w-full items-center justify-between text-[10px]">
              <span className={`rounded-full border px-2 py-0.5 font-medium ${palette.badge}`}>
                {drawn.card.element}
              </span>
              <span
                className={`font-data rounded-full px-2 py-0.5 ${
                  drawn.reversed
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-cyan-500/15 text-cyan-300'
                }`}
              >
                {drawn.reversed ? 'Reversed' : 'Upright'}
              </span>
            </div>

            <div className={drawn.reversed ? 'rotate-180 transition-transform' : ''}>
              <SacredSigil
                arcana={drawn.card.arcana}
                number={drawn.card.number}
                accent={palette.accent}
              />
            </div>

            <div>
              <h4 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
                {drawn.card.name}
              </h4>
              <p className="font-data mt-0.5 text-[10px] text-[#9BA3B8]">{drawn.card.astrology}</p>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}
