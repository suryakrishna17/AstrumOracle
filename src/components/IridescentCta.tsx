import type { ButtonHTMLAttributes } from 'react';

/**
 * 4-pointed astroid emblem inside a circle matching the Iridescent.AI geometric mark.
 */
export function AstroidEmblem({
  className = 'h-5 w-5',
  cutout = false,
}: {
  className?: string;
  cutout?: boolean;
}) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {cutout ? (
        <path
          d="M16 4 C16.9 11.2 20.8 15.1 28 16 C20.8 16.9 16.9 20.8 16 28 C15.1 20.8 11.2 16.9 4 16 C11.2 15.1 15.1 11.2 16 4 Z"
          fill="currentColor"
        />
      ) : (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 2 C23.732 2 30 8.268 30 16 C30 23.732 23.732 30 16 30 C8.268 30 2 23.732 2 16 C2 8.268 8.268 2 16 2 Z M16 5.5 C15.15 11.85 11.85 15.15 5.5 16 C11.85 16.85 15.15 20.15 16 26.5 C16.85 20.15 20.15 16.85 26.5 16 C20.15 15.15 16.85 11.85 16 5.5 Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

interface SplitCtaProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  hoverLabel?: string;
}

/**
 * Signature split outlined rectangular button + solid white star square block.
 */
export function IridescentSplitCta({
  label,
  hoverLabel,
  className = '',
  ...props
}: SplitCtaProps) {
  return (
    <button
      type="button"
      {...props}
      className={`irid-cta-btn cursor-pointer focus-visible:ring-2 focus-visible:ring-[#22D3EE] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <span className="irid-cta-label-track px-4 font-display text-[11px] font-bold tracking-[0.14em] uppercase">
        <span>{label}</span>
        <span aria-hidden="true" className="text-[#67E8F9]">
          {hoverLabel ?? label}
        </span>
      </span>
      <span className="irid-cta-icon-box">
        <AstroidEmblem cutout className="irid-cta-star h-5 w-5" />
      </span>
    </button>
  );
}
