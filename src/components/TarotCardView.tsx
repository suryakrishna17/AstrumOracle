import type { DrawnTarotCard, ZodiacElement } from '../../shared/types';

const ELEMENT_PALETTES: Record<
  ZodiacElement,
  { accent: string; glow: string; badge: string }
> = {
  Fire: {
    accent: '#E5A93C',
    glow: 'rgba(229, 169, 60, 0.22)',
    badge: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
  },
  Water: {
    accent: '#60A5FA',
    glow: 'rgba(96, 165, 250, 0.22)',
    badge: 'text-sky-300 border-sky-400/30 bg-sky-400/10',
  },
  Air: {
    accent: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.22)',
    badge: 'text-violet-300 border-violet-400/30 bg-violet-400/10',
  },
  Earth: {
    accent: '#5EEAD4',
    glow: 'rgba(94, 234, 212, 0.22)',
    badge: 'text-teal-300 border-teal-400/30 bg-teal-400/10',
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
        <p className="text-xs font-medium tracking-wider text-[#D4AF37] uppercase">
          {drawn.positionName}
        </p>
        {!compact && (
          <p className="mt-0.5 max-w-[210px] text-[11px] text-[#8E96AA]">
            {drawn.positionMeaning}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={revealed ? onInspect : onToggleReveal}
        className={`group perspective-1000 relative cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-2xl ${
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
          <div className="backface-hidden celestial-glass-gold absolute inset-0 flex flex-col items-center justify-center rounded-2xl p-4 transition-colors duration-200 group-hover:border-[#E5C158]/60">
            <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#090E1B]/90">
              <svg viewBox="0 0 80 80" className="h-16 w-16 text-[#D4AF37]" aria-hidden="true">
                <circle cx="40" cy="40" r="28" fill="none" stroke="currentColor" strokeOpacity="0.45" />
                <circle cx="40" cy="40" r="18" fill="none" stroke="currentColor" strokeDasharray="2 3" />
                <path
                  d="M40 12 L44 36 L68 40 L44 44 L40 68 L36 44 L12 40 L36 36 Z"
                  fill="currentColor"
                  opacity="0.8"
                />
              </svg>
              <span className="mt-3 text-[11px] tracking-[0.2em] text-[#E5C158] uppercase">
                Tap to Reveal
              </span>
            </div>
          </div>

          {/* Card Front */}
          <div
            className="backface-hidden rotate-y-180 celestial-glass absolute inset-0 flex flex-col items-center justify-between rounded-2xl p-3.5 text-center transition-colors duration-200 group-hover:border-[#D4AF37]/50"
            style={{ boxShadow: `0 16px 40px -16px ${palette.glow}` }}
          >
            <div className="flex w-full items-center justify-between text-[10px]">
              <span className={`rounded-full border px-2 py-0.5 font-medium ${palette.badge}`}>
                {drawn.card.element}
              </span>
              <span
                className={`font-data rounded-full px-2 py-0.5 ${
                  drawn.reversed
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-emerald-500/15 text-emerald-300'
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
              <h4 className="font-editorial text-lg font-semibold leading-tight text-[#F4F1EA]">
                {drawn.card.name}
              </h4>
              <p className="mt-0.5 text-[11px] text-[#A8B0C2]">{drawn.card.astrology}</p>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}
