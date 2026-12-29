import { useMemo, useState } from 'react';
import { SPREAD_DEFINITIONS, TAROT_DECK } from '../../shared/tarotDeck';
import type { DrawnTarotCard, SpreadType } from '../../shared/types';
import { AstroidEmblem } from './IridescentCta';

interface Props {
  spreadType: SpreadType;
  allowReversals: boolean;
  onCompleteSpread: (cards: DrawnTarotCard[]) => void;
  onCancel: () => void;
}

/**
 * Tactile fanned Tarot deck letting users hand-pick cards into spread positions.
 */
export function TarotDeckFan({
  spreadType,
  allowReversals,
  onCompleteSpread,
  onCancel,
}: Props) {
  const spread = SPREAD_DEFINITIONS[spreadType];
  const [shuffledDeck] = useState(() => {
    const copy = [...TAROT_DECK];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    // Display 21 evenly fanned mystery cards for sleek viewport fit
    return copy.slice(0, 21);
  });

  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const needed = spread.positions.length;

  const pickedCards: DrawnTarotCard[] = useMemo(
    () =>
      pickedIndices.map((deckIdx, posIdx) => ({
        card: shuffledDeck[deckIdx],
        positionIndex: posIdx,
        positionName: spread.positions[posIdx].name,
        positionMeaning: spread.positions[posIdx].meaning,
        reversed: allowReversals ? Math.random() < 0.28 : false,
      })),
    [pickedIndices, shuffledDeck, spread.positions, allowReversals],
  );

  function handlePick(deckIdx: number) {
    if (pickedIndices.includes(deckIdx) || pickedIndices.length >= needed) return;
    const next = [...pickedIndices, deckIdx];
    setPickedIndices(next);
    if (next.length === needed) {
      const finalCards = next.map((idx, posIdx) => ({
        card: shuffledDeck[idx],
        positionIndex: posIdx,
        positionName: spread.positions[posIdx].name,
        positionMeaning: spread.positions[posIdx].meaning,
        reversed: allowReversals ? Math.random() < 0.28 : false,
      }));
      onCompleteSpread(finalCards);
    }
  }

  return (
    <div className="celestial-glass-gold rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
        <div>
          <h3 className="font-display text-base font-semibold tracking-wider text-white uppercase">
            Pick Your Cards ({pickedIndices.length} / {needed})
          </h3>
          <p className="mt-0.5 text-xs text-[#67E8F9]">
            Next Position:{' '}
            {pickedIndices.length < needed
              ? `${spread.positions[pickedIndices.length].name} — ${spread.positions[pickedIndices.length].meaning}`
              : 'Spread Complete'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-lg border border-white/25 px-3 py-1.5 text-xs text-[#CBD2E0] hover:border-white hover:text-white"
        >
          Cancel Fan Pick
        </button>
      </div>

      {/* Curved Arc Fan — swipeable horizontal strip on mobile, fanned arc on larger screens */}
      <div className="no-scrollbar mt-5 flex min-h-[145px] items-center justify-start gap-2 overflow-x-auto px-2 pb-4 sm:mt-6 sm:min-h-[170px] sm:justify-center sm:gap-1.5 sm:overflow-visible sm:py-2 sm:-space-x-6">
        {shuffledDeck.map((_, idx) => {
          const isPicked = pickedIndices.includes(idx);
          const mid = (shuffledDeck.length - 1) / 2;
          const offset = idx - mid;
          const tiltDeg = offset * 1.9;
          const arcY = Math.abs(offset) * 1.4;
          return (
            <button
              key={idx}
              type="button"
              disabled={isPicked}
              onClick={() => handlePick(idx)}
              style={{
                transform: `rotate(${tiltDeg}deg) translateY(${arcY}px)`,
              }}
              aria-label={`Select mystery card ${idx + 1} from deck`}
              className={`group flex h-24 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border transition-all duration-200 sm:h-28 sm:w-16 ${
                isPicked
                  ? '-translate-y-4 border-cyan-400 bg-cyan-500/20 opacity-30'
                  : 'border-white/25 bg-black/95 hover:-translate-y-3 hover:border-[#67E8F9] hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.5)]'
              }`}
            >
              <AstroidEmblem className="h-5 w-5 text-white transition-transform duration-200 group-hover:rotate-90 group-hover:text-[#67E8F9]" />
              <span className="font-data mt-1 text-[8px] text-[#9BA3B8]">
                {pickedIndices.indexOf(idx) >= 0 ? `#${pickedIndices.indexOf(idx) + 1}` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {pickedCards.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
          {pickedCards.map((pc) => (
            <span
              key={pc.positionIndex}
              className="rounded border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 font-data text-[#67E8F9]"
            >
              {pc.positionName}: Selected
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
