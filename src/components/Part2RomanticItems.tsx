import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';

interface Part2RomanticItemsProps {
  active: boolean;
  lightsOff: boolean;
  onRingBell: () => void;
  onSparkItem: (pitchOffset?: number) => void;
}

interface FloatingSpark {
  id: number;
  source: 'left-lantern' | 'right-lantern' | 'left-bell' | 'right-bell' | 'love-letter';
  hx: number;
  kind: 'heart' | 'gold';
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  kind: 'gold' | 'petal' | 'heart';
}

const LEFT_WHISPERS = [
  'Forever begins 09 December 2026',
  'Every road brought us home to each other',
  'Two hearts under one warm sky',
];

const RIGHT_WHISPERS = [
  'A lifetime of warmth & gentle laughter',
  'Always my favorite story, Rafid & Dilruba',
  'Hand in hand through every season',
];

export const Part2RomanticItems: React.FC<Part2RomanticItemsProps> = React.memo(({
  active,
  lightsOff,
  onRingBell,
  onSparkItem,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<DustParticle[]>([]);
  const lastTrailRef = useRef({ x: -999, y: -999, time: 0 });
  const sparkIdRef = useRef(0);

  const [sparks, setSparks] = useState<FloatingSpark[]>([]);
  const [ringLeftKey, setRingLeftKey] = useState(0);
  const [ringRightKey, setRingRightKey] = useState(0);
  const [leftLanternBoost, setLeftLanternBoost] = useState(false);
  const [rightLanternBoost, setRightLanternBoost] = useState(false);
  const [leftWhisper, setLeftWhisper] = useState<string | null>(null);
  const [rightWhisper, setRightWhisper] = useState<string | null>(null);

  const leftIdxRef = useRef(0);
  const rightIdxRef = useRef(0);
  const leftTimerRef = useRef<number | null>(null);
  const rightTimerRef = useRef<number | null>(null);

  const spawnSparks = (source: FloatingSpark['source'], count: number) => {
    const batch: FloatingSpark[] = Array.from({ length: count }, (_, idx) => ({
      id: ++sparkIdRef.current,
      source,
      hx: (Math.random() - 0.5) * 34,
      kind: idx % 3 === 0 ? 'gold' : 'heart',
    }));
    setSparks((prev) => [...prev.slice(-24), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 2000);
  };

  // Ambient 60fps Candlelight Stardust & Rose Petal canvas for Part 2 cursor/tap trails
  useEffect(() => {
    if (!active) {
      particlesRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
    };
    resize();

    const spawnDust = (x: number, y: number, count: number, burst = false) => {
      const arr = particlesRef.current;
      const kinds: DustParticle['kind'][] = ['gold', 'petal', 'heart'];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = burst ? 18 + Math.random() * 48 : 6 + Math.random() * 16;
        const kind = kinds[i % kinds.length];
        arr.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst ? 22 : 12),
          size: kind === 'gold' ? 2 + Math.random() * 2 : 4.2 + Math.random() * 3.8,
          life: 0,
          maxLife: burst ? 1.15 + Math.random() * 0.55 : 0.85 + Math.random() * 0.45,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 2.5,
          kind,
        });
      }
      if (arr.length > 130) {
        arr.splice(0, arr.length - 130);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastTrailRef.current.x;
      const dy = e.clientY - lastTrailRef.current.y;
      if (Math.hypot(dx, dy) > 18 && now - lastTrailRef.current.time > 34) {
        lastTrailRef.current = { x: e.clientX, y: e.clientY, time: now };
        spawnDust(e.clientX, e.clientY, 1, false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea')) return;
      spawnDust(e.clientX, e.clientY, 6, true);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const drawHeart = (size: number) => {
      const s = size * 0.52;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(s * 0.5, -s * 0.4, s * 1.35, s * 0.25, 0, s * 1.3);
      ctx.bezierCurveTo(-s * 1.35, s * 0.25, -s * 0.5, -s * 0.4, 0, s * 0.35);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const arr = particlesRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          arr.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 8 * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.rot += p.rotSpeed * dt;

        const alpha = (1 - p.life / p.maxLife) * 0.82;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle =
          p.kind === 'gold'
            ? '#F6CC82'
            : p.kind === 'petal'
              ? '#F3A1B4'
              : '#DF5A7A';

        if (p.kind === 'gold') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.45, p.size * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawHeart(p.size);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      if (leftTimerRef.current) window.clearTimeout(leftTimerRef.current);
      if (rightTimerRef.current) window.clearTimeout(rightTimerRef.current);
    };
  }, [active]);

  if (!active) return null;

  const triggerBell = (side: 'left' | 'right') => {
    onRingBell();
    if (side === 'left') {
      setRingLeftKey((k) => k + 1);
      spawnSparks('left-bell', 5);
    } else {
      setRingRightKey((k) => k + 1);
      spawnSparks('right-bell', 5);
    }
  };

  const triggerLeftNoteAndLantern = () => {
    onSparkItem(0);
    setLeftLanternBoost(true);
    window.setTimeout(() => setLeftLanternBoost(false), 950);
    spawnSparks('left-lantern', 6);
    const msg = LEFT_WHISPERS[leftIdxRef.current % LEFT_WHISPERS.length];
    leftIdxRef.current += 1;
    setLeftWhisper(msg);
    if (leftTimerRef.current) window.clearTimeout(leftTimerRef.current);
    leftTimerRef.current = window.setTimeout(() => setLeftWhisper(null), 3200);
  };

  const triggerRightKeepsakeAndLantern = () => {
    onSparkItem(3);
    setRightLanternBoost(true);
    window.setTimeout(() => setRightLanternBoost(false), 950);
    spawnSparks('right-lantern', 6);
    const msg = RIGHT_WHISPERS[rightIdxRef.current % RIGHT_WHISPERS.length];
    rightIdxRef.current += 1;
    setRightWhisper(msg);
    if (rightTimerRef.current) window.clearTimeout(rightTimerRef.current);
    rightTimerRef.current = window.setTimeout(() => setRightWhisper(null), 3200);
  };

  const renderFloatingSparks = (source: FloatingSpark['source']) =>
    sparks
      .filter((s) => s.source === source)
      .map((s) => (
        <span
          key={s.id}
          aria-hidden="true"
          style={{ '--hx': `${s.hx.toFixed(1)}px` } as React.CSSProperties}
          className="animate-heart-rise pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2"
        >
          {s.kind === 'heart' ? (
            <Heart className="h-3.5 w-3.5 fill-[#DF5677] text-[#DF5677] drop-shadow-[0_2px_4px_rgba(255,255,255,0.65)]" />
          ) : (
            <span className="block h-2 w-2 rounded-full bg-[#FFE39A] shadow-[0_0_8px_rgba(255,214,120,0.95)]" />
          )}
        </span>
      ));

  return (
    <>
      {/* Ambient Part 2 Stardust & Petal Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[13] h-full w-full motion-reduce:hidden"
      />

      {/* Interactive Romantic Stage Items framing the Couple in Part 2 */}
      <div className="pointer-events-none absolute inset-0 z-[24] select-none">
        {/* Top-Left Hanging Brass Wedding Bell & Silk Ribbon */}
        <div className="pointer-events-auto absolute left-2 top-16 sm:left-6 sm:top-20 md:left-10 md:top-24">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerBell('left');
            }}
            aria-label="Ring the left wedding bell"
            className="group relative flex h-14 w-12 sm:h-16 sm:w-14 cursor-pointer flex-col items-center justify-start focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            {renderFloatingSparks('left-bell')}
            <svg
              key={ringLeftKey}
              viewBox="0 0 48 64"
              className={`h-full w-full drop-shadow-[0_6px_12px_rgba(122,28,56,0.2)] transition-transform duration-200 group-hover:scale-105 ${
                ringLeftKey > 0 ? 'animate-bell-ring' : 'animate-bell-swing'
              }`}
              fill="none"
            >
              {/* Silk hanging cord & bow */}
              <line x1="24" y1="0" x2="24" y2="14" stroke="#C99870" strokeWidth="1.4" />
              <path d="M24 14 C16 9, 12 16, 19 18 Z" fill="#E87A96" />
              <path d="M24 14 C32 9, 36 16, 29 18 Z" fill="#DF6583" />
              <path d="M23 16 L18 26 M25 16 L30 26" stroke="#E87A96" strokeWidth="1.6" strokeLinecap="round" />
              {/* Warm brass wedding bell */}
              <defs>
                <linearGradient id="bellGoldL" x1="12" y1="18" x2="36" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFF5D6" />
                  <stop offset="45%" stopColor="#E6B974" />
                  <stop offset="100%" stopColor="#B67F3C" />
                </linearGradient>
              </defs>
              <path
                d="M24 18 C17 18, 14 25, 13.5 34 C13 40, 9 43, 8.5 45 L39.5 45 C39 43, 35 40, 34.5 34 C34 25, 31 18, 24 18 Z"
                fill="url(#bellGoldL)"
                stroke="#9C6A2E"
                strokeWidth="1"
              />
              <path d="M18 23 C17 28, 16.5 34, 15 41" stroke="#FFFDF5" strokeOpacity="0.6" strokeWidth="1.4" strokeLinecap="round" />
              <ellipse cx="24" cy="45.5" rx="15.5" ry="2.2" fill="#9E6E33" />
              <circle cx="24" cy="48.5" r="2.8" fill="#D49E57" />
            </svg>
          </button>
        </div>

        {/* Top-Right Hanging Brass Wedding Bell & Silk Ribbon */}
        <div className="pointer-events-auto absolute right-2 top-16 sm:right-6 sm:top-20 md:right-10 md:top-24">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerBell('right');
            }}
            aria-label="Ring the right wedding bell"
            className="group relative flex h-14 w-12 sm:h-16 sm:w-14 cursor-pointer flex-col items-center justify-start focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            {renderFloatingSparks('right-bell')}
            <svg
              key={ringRightKey}
              viewBox="0 0 48 64"
              className={`h-full w-full drop-shadow-[0_6px_12px_rgba(122,28,56,0.2)] transition-transform duration-200 group-hover:scale-105 ${
                ringRightKey > 0 ? 'animate-bell-ring' : 'animate-bell-swing'
              }`}
              style={{ animationDelay: ringRightKey > 0 ? '0s' : '-2.2s' }}
              fill="none"
            >
              <line x1="24" y1="0" x2="24" y2="14" stroke="#C99870" strokeWidth="1.4" />
              <path d="M24 14 C16 9, 12 16, 19 18 Z" fill="#E87A96" />
              <path d="M24 14 C32 9, 36 16, 29 18 Z" fill="#DF6583" />
              <path d="M23 16 L18 26 M25 16 L30 26" stroke="#E87A96" strokeWidth="1.6" strokeLinecap="round" />
              <defs>
                <linearGradient id="bellGoldR" x1="12" y1="18" x2="36" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFF5D6" />
                  <stop offset="45%" stopColor="#E6B974" />
                  <stop offset="100%" stopColor="#B67F3C" />
                </linearGradient>
              </defs>
              <path
                d="M24 18 C17 18, 14 25, 13.5 34 C13 40, 9 43, 8.5 45 L39.5 45 C39 43, 35 40, 34.5 34 C34 25, 31 18, 24 18 Z"
                fill="url(#bellGoldR)"
                stroke="#9C6A2E"
                strokeWidth="1"
              />
              <path d="M18 23 C17 28, 16.5 34, 15 41" stroke="#FFFDF5" strokeOpacity="0.6" strokeWidth="1.4" strokeLinecap="round" />
              <ellipse cx="24" cy="45.5" rx="15.5" ry="2.2" fill="#9E6E33" />
              <circle cx="24" cy="48.5" r="2.8" fill="#D49E57" />
            </svg>
          </button>
        </div>

        {/* Bottom-Left Candlelit Glass Lantern + Wax-Sealed Love Letter */}
        <div className="pointer-events-auto absolute bottom-2 left-1 sm:bottom-3 sm:left-6 md:left-12">
          {leftWhisper && (
            <div
              role="status"
              className={`pointer-events-none absolute bottom-full left-0 mb-2 w-44 sm:w-52 rounded-2xl border px-3 py-1.5 font-serif text-xs sm:text-sm italic shadow-md backdrop-blur-sm transition-all duration-300 ${
                lightsOff
                  ? 'border-[#F3D5A6]/45 bg-[#2A1424]/88 text-[#FFF3E3]'
                  : 'border-[#D8B48A]/70 bg-white/92 text-[#7A1C38]'
              }`}
            >
              &ldquo;{leftWhisper}&rdquo;
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerLeftNoteAndLantern();
            }}
            aria-label="Tap candlelit lantern and love note for a romantic wish"
            className="group relative flex h-16 w-20 sm:h-20 sm:w-24 cursor-pointer items-end justify-start focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            {renderFloatingSparks('left-lantern')}
            {/* Warm candle halo */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -left-2 bottom-0 h-16 w-16 sm:h-20 sm:w-20 transition-all duration-300 ${
                leftLanternBoost ? 'scale-125 opacity-100' : 'opacity-75 group-hover:opacity-95'
              } bg-[radial-gradient(closest-side,rgba(255,222,150,0.65)_0%,rgba(255,190,120,0.22)_58%,transparent_100%)]`}
            />
            <svg viewBox="0 0 88 76" className="relative h-full w-full" fill="none">
              {/* Soft ground shadow */}
              <ellipse cx="42" cy="70" rx="34" ry="4" fill={lightsOff ? 'rgba(0,0,0,0.55)' : 'rgba(110,48,60,0.16)'} />
              {/* Brass & Glass Floor Hurricane Lantern */}
              <path d="M22 14 C22 6, 36 6, 36 14" stroke="#A67A4B" strokeWidth="1.6" />
              <path d="M19 20 L29 14 L39 20 Z" fill="#8C6038" stroke="#C99870" strokeWidth="0.8" />
              <rect
                x="18"
                y="20"
                width="22"
                height="44"
                rx="2.5"
                fill="rgba(255,248,232,0.32)"
                stroke="#9E6E42"
                strokeWidth="1.5"
              />
              {/* Candle & flickering flame inside */}
              <rect x="25.5" y="42" width="7" height="20" rx="1.5" fill="#FFF7EB" />
              <g className="animate-candle-flicker">
                <ellipse cx="29" cy="36.5" rx="3.4" ry="5.5" fill="#FFCE6B" opacity="0.7" />
                <ellipse cx="29" cy="37.2" rx="1.7" ry="3.4" fill="#FFFDF4" />
              </g>
              <rect x="16" y="63" width="26" height="4.5" rx="1.5" fill="#7D5430" />

              {/* Pressed Blush Rose Petals & Wax-Sealed Love Note beside lantern */}
              <g className="transition-transform duration-200 group-hover:-translate-y-0.5">
                <rect
                  x="44"
                  y="48"
                  width="32"
                  height="20"
                  rx="2.5"
                  transform="rotate(-8 44 48)"
                  fill="#FFF9F0"
                  stroke="#D8B48A"
                  strokeWidth="1.1"
                />
                <path
                  d="M44.5 48.5 L61 56.5 L75.5 44.5"
                  stroke="#D8B48A"
                  strokeWidth="1"
                  fill="none"
                />
                {/* Crimson Heart Wax Seal */}
                <circle cx="60" cy="56" r="4.2" fill="#B5284A" />
                <circle cx="59.4" cy="55.3" r="1.4" fill="#E87A96" opacity="0.65" />
              </g>
              {/* Scattered rose petals */}
              <ellipse cx="14" cy="68" rx="3.5" ry="1.8" fill="#E66C88" opacity="0.85" />
              <ellipse cx="78" cy="67" rx="3" ry="1.6" fill="#F29EB0" opacity="0.85" />
            </svg>
          </button>
        </div>

        {/* Bottom-Right Candlelit Glass Lantern + Pressed Rose Bouquet Keepsake */}
        <div className="pointer-events-auto absolute bottom-2 right-1 sm:bottom-3 sm:right-6 md:right-12">
          {rightWhisper && (
            <div
              role="status"
              className={`pointer-events-none absolute bottom-full right-0 mb-2 w-44 sm:w-52 rounded-2xl border px-3 py-1.5 font-serif text-xs sm:text-sm italic shadow-md backdrop-blur-sm transition-all duration-300 ${
                lightsOff
                  ? 'border-[#F3D5A6]/45 bg-[#2A1424]/88 text-[#FFF3E3]'
                  : 'border-[#D8B48A]/70 bg-white/92 text-[#7A1C38]'
              }`}
            >
              &ldquo;{rightWhisper}&rdquo;
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerRightKeepsakeAndLantern();
            }}
            aria-label="Tap right candlelit lantern and rose bouquet for a romantic blessing"
            className="group relative flex h-16 w-20 sm:h-20 sm:w-24 cursor-pointer items-end justify-end focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            {renderFloatingSparks('right-lantern')}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -right-2 bottom-0 h-16 w-16 sm:h-20 sm:w-20 transition-all duration-300 ${
                rightLanternBoost ? 'scale-125 opacity-100' : 'opacity-75 group-hover:opacity-95'
              } bg-[radial-gradient(closest-side,rgba(255,222,150,0.65)_0%,rgba(255,190,120,0.22)_58%,transparent_100%)]`}
            />
            <svg viewBox="0 0 88 76" className="relative h-full w-full" fill="none">
              <ellipse cx="46" cy="70" rx="34" ry="4" fill={lightsOff ? 'rgba(0,0,0,0.55)' : 'rgba(110,48,60,0.16)'} />
              {/* Miniature Hand-tied Rose & Sage Bouquet */}
              <g className="transition-transform duration-200 group-hover:-translate-y-0.5">
                <path d="M22 50 C14 44, 10 52, 18 57 Z" fill="#8EA36E" />
                <path d="M32 48 C38 42, 42 50, 35 56 Z" fill="#9EB27D" />
                <circle cx="22" cy="52" r="5.5" fill="#DF5677" />
                <circle cx="22" cy="51.5" r="2.6" fill="#F6A2B5" />
                <circle cx="30" cy="54" r="5" fill="#F28FA4" />
                <circle cx="30" cy="53.5" r="2.2" fill="#FFD3DC" />
                <circle cx="26" cy="58" r="4.5" fill="#B92D49" />
                {/* Satin bow wrap */}
                <path d="M20 62 L32 62 L29 68 L23 68 Z" fill="#EAD0B3" stroke="#C99870" strokeWidth="0.8" />
              </g>

              {/* Brass & Glass Floor Hurricane Lantern */}
              <path d="M52 14 C52 6, 66 6, 66 14" stroke="#A67A4B" strokeWidth="1.6" />
              <path d="M49 20 L59 14 L69 20 Z" fill="#8C6038" stroke="#C99870" strokeWidth="0.8" />
              <rect
                x="48"
                y="20"
                width="22"
                height="44"
                rx="2.5"
                fill="rgba(255,248,232,0.32)"
                stroke="#9E6E42"
                strokeWidth="1.5"
              />
              <rect x="55.5" y="42" width="7" height="20" rx="1.5" fill="#FFF7EB" />
              <g className="animate-candle-flicker" style={{ animationDelay: '-1.1s' }}>
                <ellipse cx="59" cy="36.5" rx="3.4" ry="5.5" fill="#FFCE6B" opacity="0.7" />
                <ellipse cx="59" cy="37.2" rx="1.7" ry="3.4" fill="#FFFDF4" />
              </g>
              <rect x="46" y="63" width="26" height="4.5" rx="1.5" fill="#7D5430" />

              {/* Scattered rose petals */}
              <ellipse cx="12" cy="68" rx="3" ry="1.6" fill="#F29EB0" opacity="0.85" />
              <ellipse cx="76" cy="68" rx="3.4" ry="1.8" fill="#E66C88" opacity="0.85" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
});
