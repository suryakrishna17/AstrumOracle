import type { DrawnTarotCard, ZodiacElement } from '../../shared/types';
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

function SacredSigil({
  element,
  arcana,
  number,
  accent,
}: {
  element: ZodiacElement;
  arcana: string;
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
        r="34"
        fill="none"
        stroke={accent}
        strokeOpacity="0.35"
        strokeDasharray="2 3"
      />
      <circle cx="60" cy="70" r="24" fill="none" stroke={accent} strokeOpacity="0.55" />

      {/* Elemental Triangle / Sacred Geometry */}
      {element === 'Fire' && (
        <polygon
          points="60,38 86,86 34,86"
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
        />
      )}
      {element === 'Water' && (
        <polygon
          points="34,54 86,54 60,100"
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
        />
      )}
      {element === 'Air' && (
        <g stroke={accent} strokeWidth="1.6" fill="none">
          <polygon points="60,38 86,86 34,86" />
          <line x1="39" y1="62" x2="81" y2="62" />
        </g>
      )}
      {element === 'Earth' && (
        <g stroke={accent} strokeWidth="1.6" fill="none">
          <polygon points="34,54 86,54 60,100" />
          <line x1="39" y1="78" x2="81" y2="78" />
        </g>
      )}

      {/* Major Arcana crown star */}
      {arcana === 'Major' && (
        <path
          d="M60 16 L63 24 L71 27 L63 30 L60 38 L57 30 L49 27 L57 24 Z"
          fill={accent}
          opacity="0.85"
        />
      )}

      <text
        x="60"
        y="124"
        textAnchor="middle"
        fill={accent}
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        opacity="0.85"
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
                element={drawn.card.element}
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
