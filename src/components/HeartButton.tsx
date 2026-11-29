import React from 'react';
import { Heart } from 'lucide-react';

interface HeartButtonProps {
  isHolding: boolean;
  onPressStart: () => void;
  onPressEnd: () => void;
  onKeyTap: () => void;
}

export const HeartButton: React.FC<HeartButtonProps> = React.memo(({
  isHolding,
  onPressStart,
  onPressEnd,
  onKeyTap,
}) => {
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
      className={`group relative inline-flex min-h-[26px] cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-full border border-white/65 bg-white/30 px-2.5 py-0.5 sm:px-3 sm:py-0.5 font-sans text-[10px] sm:text-[11px] font-semibold tracking-wide text-[#6A1631] shadow-[0_4px_14px_-5px_rgba(45,68,78,0.28)] backdrop-blur-md transition-transform duration-150 select-none hover:bg-white/42 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0 ${
        isHolding ? 'scale-95 bg-white/48' : 'hover:scale-[1.03] active:scale-95'
      }`}
    >
      {/* Subtle liquid-glass top specular rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-white/85 to-transparent"
      />
      {/* Shimmer sweep on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent group-hover:animate-[shimmerSweep_1.1s_ease-out]"
      />

      <Heart
        className={`relative z-10 h-2.5 w-2.5 fill-[#B5284A] text-[#B5284A] transition-transform duration-200 ${
          isHolding ? 'scale-125' : 'group-hover:scale-110'
        }`}
        aria-hidden="true"
      />
      <span className="relative z-10 drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]">
        Bring Us Together
      </span>
      <Heart
        className={`relative z-10 h-2.5 w-2.5 fill-[#B5284A] text-[#B5284A] transition-transform duration-200 ${
          isHolding ? 'scale-125' : 'group-hover:scale-110'
        }`}
        aria-hidden="true"
      />
    </button>
  );
});
