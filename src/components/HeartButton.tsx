import React from 'react';
import { Heart } from 'lucide-react';

interface HeartButtonProps {
  progress: number;
  isHolding: boolean;
  hasStarted: boolean;
  onPressStart: () => void;
  onPressEnd: () => void;
  onKeyTap: () => void;
}

export const HeartButton: React.FC<HeartButtonProps> = ({
  progress,
  isHolding,
  hasStarted,
  onPressStart,
  onPressEnd,
  onKeyTap,
}) => {
  const pct = Math.min(100, Math.max(0, Math.round(progress * 100)));

  const statusText = !hasStarted
    ? 'Tap, click, or press & hold'
    : pct < 40
      ? 'Keep going — bring them closer'
      : pct < 80
        ? 'Almost halfway to forever'
        : 'Just a step away from each other';

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    onPressStart();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    onPressEnd();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) {
        onPressStart();
      } else {
        onKeyTap();
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onPressEnd();
    }
  };

  return (
    <div className="flex flex-col items-center gap-3.5 select-none">
      {/* Main Romantic Pill-Heart CTA Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={onPressEnd}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        aria-label="Bring us together — tap, click, or hold to bring the bride and groom together"
        style={{ touchAction: 'none' }}
        className={`group relative inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#F3D8BA]/80 px-6 py-3.5 sm:px-8 sm:py-4 font-sans text-sm sm:text-base font-semibold tracking-wide text-white transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0 ${
          isHolding
            ? 'scale-95 shadow-[0_6px_20px_-4px_rgba(139,30,63,0.55)]'
            : 'animate-heart-pulse hover:scale-[1.03] active:scale-95'
        }`}
      >
        {/* Romantic Burgundy-to-Rose Gradient Surface */}
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#A6264B] via-[#8B1E3F] to-[#6B132D]"
        />
        {/* Subtle Champagne Rim Highlight */}
        <span
          aria-hidden="true"
          className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#F7E3C6]/80 to-transparent"
        />
        {/* Shimmer sweep on hover */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent group-hover:animate-[shimmerSweep_1.1s_ease-out]"
        />

        <Heart
          className={`relative z-10 h-4 w-4 sm:h-[18px] sm:w-[18px] fill-[#FAD4DC] text-[#FAD4DC] transition-transform duration-200 ${
            isHolding ? 'scale-125' : 'group-hover:scale-110'
          }`}
          aria-hidden="true"
        />
        <span className="relative z-10">Bring Us Together</span>
        <Heart
          className={`relative z-10 h-4 w-4 sm:h-[18px] sm:w-[18px] fill-[#FAD4DC] text-[#FAD4DC] transition-transform duration-200 ${
            isHolding ? 'scale-125' : 'group-hover:scale-110'
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Progress Track & Journey Distance Readout */}
      <div className="flex w-56 sm:w-64 flex-col items-center gap-1.5">
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Couple reunion progress"
          className="relative h-2 w-full overflow-hidden rounded-full border border-[#D8B48A]/45 bg-white/75 shadow-inner"
        >
          {/* Left groom bar converging inward */}
          <div
            className="absolute left-0 top-0 bottom-0 rounded-l-full bg-gradient-to-r from-[#C99870] to-[#A6264B] transition-[width] duration-75"
            style={{ width: `${pct / 2}%` }}
          />
          {/* Right bride bar converging inward */}
          <div
            className="absolute right-0 top-0 bottom-0 rounded-r-full bg-gradient-to-l from-[#C99870] to-[#A6264B] transition-[width] duration-75"
            style={{ width: `${pct / 2}%` }}
          />
          {/* Center meeting heart marker */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#8B1E3F]/85 shadow-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[#6B4C52]">
          <span>{statusText}</span>
          <span aria-hidden="true" className="text-[#C99870]">·</span>
          <span className="tabular-nums font-semibold text-[#7A1C38]">{pct}%</span>
        </div>
      </div>
    </div>
  );
};
