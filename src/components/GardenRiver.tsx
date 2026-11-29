import React, { useEffect, useRef } from 'react';

interface GardenRiverProps {
  opacity: number;
}

interface Fish {
  x: number;
  yPct: number; // 0.28..0.84 vertical band within the water area
  dir: 1 | -1; // 1 = swimming right, -1 = swimming left
  baseSpeed: number;
  speedBoost: number;
  length: number;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  palette: 'kohaku' | 'goldfish' | 'silver' | 'amber';
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface Bubble {
  x: number;
  y: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

function drawFish(ctx: CanvasRenderingContext2D, fish: Fish, timeSec: number, yPx: number) {
  const len = fish.length;
  const swimFreq = 5.4 + fish.speedBoost * 0.08;
  const wag = Math.sin(timeSec * swimFreq + fish.phase);
  const tailWag = Math.sin(timeSec * swimFreq + fish.phase - 1.15);

  ctx.save();
  ctx.translate(fish.x, yPx);
  if (fish.dir === -1) {
    ctx.scale(-1, 1);
  }

  // Soft underwater shadow beneath the fish
  ctx.save();
  ctx.translate(-1, 5);
  ctx.fillStyle = 'rgba(38, 86, 98, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.56, len * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flowing forked veil tail fin animated with tailWag
  const tailTipY = tailWag * (len * 0.34);
  let bodyFill = '#F68D5B';
  let bellyFill = '#FFF6EC';
  let finFill = 'rgba(255, 224, 198, 0.72)';
  let spotFill: string | null = '#D84E3F';

  if (fish.palette === 'kohaku') {
    bodyFill = '#FFF9F2';
    bellyFill = '#FFFDF9';
    finFill = 'rgba(255, 240, 232, 0.76)';
    spotFill = '#E25A45';
  } else if (fish.palette === 'goldfish') {
    bodyFill = '#F49752';
    bellyFill = '#FFE3BA';
    finFill = 'rgba(255, 214, 168, 0.72)';
    spotFill = '#E46A3A';
  } else if (fish.palette === 'silver') {
    bodyFill = '#E9EEF2';
    bellyFill = '#FFFFFF';
    finFill = 'rgba(236, 245, 250, 0.72)';
    spotFill = '#DF9AA8';
  } else {
    bodyFill = '#E9AF58';
    bellyFill = '#FFF2C8';
    finFill = 'rgba(255, 234, 178, 0.74)';
    spotFill = '#C86D3B';
  }

  // Tail fin
  ctx.fillStyle = finFill;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, wag * 1.2);
  ctx.quadraticCurveTo(-len * 0.76, -len * 0.34 + tailTipY, -len * 0.94, -len * 0.24 + tailTipY);
  ctx.quadraticCurveTo(-len * 0.72, tailTipY * 0.6, -len * 0.9, len * 0.28 + tailTipY);
  ctx.quadraticCurveTo(-len * 0.72, len * 0.34 + tailTipY, -len * 0.42, wag * 1.2);
  ctx.closePath();
  ctx.fill();

  // Pectoral fins gently fluttering
  const finSweep = Math.sin(timeSec * swimFreq * 0.8 + fish.phase) * 0.25;
  ctx.fillStyle = finFill;
  ctx.save();
  ctx.translate(len * 0.08, -len * 0.16);
  ctx.rotate(-0.48 + finSweep);
  ctx.beginPath();
  ctx.ellipse(-len * 0.1, -len * 0.09, len * 0.17, len * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(len * 0.08, len * 0.16);
  ctx.rotate(0.48 - finSweep);
  ctx.beginPath();
  ctx.ellipse(-len * 0.1, len * 0.09, len * 0.17, len * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Articulated tapered fish body
  const midY = wag * 1.4;
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(len * 0.54, 0);
  ctx.bezierCurveTo(len * 0.35, -len * 0.26, -len * 0.12, -len * 0.2 + midY, -len * 0.48, wag * 1.2);
  ctx.bezierCurveTo(-len * 0.12, len * 0.2 + midY, len * 0.35, len * 0.26, len * 0.54, 0);
  ctx.closePath();
  ctx.fill();

  // Soft sunlit belly / dorsal sheen
  ctx.fillStyle = bellyFill;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(len * 0.1, midY * 0.4, len * 0.26, len * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Koi / calico markings
  if (spotFill) {
    ctx.fillStyle = spotFill;
    ctx.beginPath();
    ctx.ellipse(len * 0.16, -len * 0.04 + midY * 0.2, len * 0.13, len * 0.085, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-len * 0.12, len * 0.03 + midY * 0.7, len * 0.1, len * 0.07, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny dark eye + highlight
  ctx.fillStyle = '#2B2226';
  ctx.beginPath();
  ctx.arc(len * 0.36, -len * 0.06, Math.max(1.2, len * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(len * 0.37, -len * 0.075, Math.max(0.5, len * 0.02), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const GardenRiver: React.FC<GardenRiverProps> = React.memo(({ opacity }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, container.clientWidth);
    let height = Math.max(76, container.clientHeight);

    const resize = () => {
      if (!container) return;
      width = Math.max(320, container.clientWidth);
      height = Math.max(76, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const fishes: Fish[] = [
      {
        x: width * 0.16,
        yPct: 0.44,
        dir: 1,
        baseSpeed: 28,
        speedBoost: 0,
        length: 25,
        phase: 0.4,
        bobAmp: 3.5,
        bobFreq: 0.9,
        palette: 'kohaku',
      },
      {
        x: width * 0.34,
        yPct: 0.68,
        dir: 1,
        baseSpeed: 22,
        speedBoost: 0,
        length: 20,
        phase: 1.9,
        bobAmp: 2.5,
        bobFreq: 1.1,
        palette: 'goldfish',
      },
      {
        x: width * 0.58,
        yPct: 0.5,
        dir: -1,
        baseSpeed: 26,
        speedBoost: 0,
        length: 24,
        phase: 2.8,
        bobAmp: 3.2,
        bobFreq: 0.85,
        palette: 'amber',
      },
      {
        x: width * 0.76,
        yPct: 0.74,
        dir: -1,
        baseSpeed: 31,
        speedBoost: 0,
        length: 19,
        phase: 4.1,
        bobAmp: 2.4,
        bobFreq: 1.2,
        palette: 'silver',
      },
      {
        x: width * 0.88,
        yPct: 0.4,
        dir: -1,
        baseSpeed: 24,
        speedBoost: 0,
        length: 22,
        phase: 5.2,
        bobAmp: 3,
        bobFreq: 1.0,
        palette: 'kohaku',
      },
      {
        x: width * 0.45,
        yPct: 0.82,
        dir: 1,
        baseSpeed: 20,
        speedBoost: 0,
        length: 16,
        phase: 3.4,
        bobAmp: 2,
        bobFreq: 1.35,
        palette: 'goldfish',
      },
      {
        x: width * 0.24,
        yPct: 0.36,
        dir: 1,
        baseSpeed: 25,
        speedBoost: 0,
        length: 21,
        phase: 0.9,
        bobAmp: 2.8,
        bobFreq: 0.95,
        palette: 'silver',
      },
      {
        x: width * 0.67,
        yPct: 0.62,
        dir: -1,
        baseSpeed: 27,
        speedBoost: 0,
        length: 23,
        phase: 2.1,
        bobAmp: 3.1,
        bobFreq: 1.05,
        palette: 'amber',
      },
    ];

    const ripples: WaterRipple[] = [];
    const bubbles: Bubble[] = [];
    let lastHoverRippleAt = 0;

    const triggerWaterInteraction = (clientX: number, clientY: number, strong: boolean) => {
      if (opacityRef.current <= 0.05) return;
      const rect = container.getBoundingClientRect();
      if (clientY < rect.top + 8 || clientY > rect.bottom) return;

      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      ripples.push({
        x: localX,
        y: localY,
        radius: 3,
        maxRadius: strong ? 44 : 26,
        life: 0,
        maxLife: strong ? 1.15 : 0.85,
      });

      if (ripples.length > 18) {
        ripples.splice(0, ripples.length - 18);
      }

      // Playfully dart nearby fish away or speed up along the current
      for (const f of fishes) {
        const fy = f.yPct * height;
        const dist = Math.hypot(f.x - localX, fy - localY);
        if (dist < (strong ? 160 : 95)) {
          f.speedBoost = Math.max(f.speedBoost, strong ? 72 : 42);
          if (strong && dist < 80) {
            f.dir = f.x >= localX ? 1 : -1;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverRippleAt < 140) return;
      lastHoverRippleAt = now;
      triggerWaterInteraction(e.clientX, e.clientY, false);
    };

    const onPointerDown = (e: PointerEvent) => {
      triggerWaterInteraction(e.clientX, e.clientY, true);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now / 1000;

      ctx.clearRect(0, 0, width, height);

      if (opacityRef.current > 0.01) {
        // Gentle translucent sunlit water ripples scrolling across the surface
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 253, 248, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        const strandCount = Math.max(6, Math.floor(width / 170));
        for (let i = 0; i < strandCount; i++) {
          const baseX = ((i * 195 + (reducedMotion ? 0 : timeSec * (16 + (i % 3) * 5))) % (width + 140)) - 70;
          const baseY = height * (0.34 + ((i * 19) % 52) / 100);
          const span = 34 + (i % 3) * 16;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.quadraticCurveTo(baseX + span * 0.5, baseY - 2.2, baseX + span, baseY);
          ctx.stroke();
        }
        ctx.restore();

        // Update & draw fish
        for (const fish of fishes) {
          if (!reducedMotion) {
            const speed = fish.baseSpeed + fish.speedBoost;
            fish.x += fish.dir * speed * dt;
            fish.speedBoost *= Math.pow(0.18, dt);
            if (fish.speedBoost < 0.3) fish.speedBoost = 0;

            if (fish.dir === 1 && fish.x > width + fish.length * 1.4) {
              fish.x = -fish.length * 1.4;
            } else if (fish.dir === -1 && fish.x < -fish.length * 1.4) {
              fish.x = width + fish.length * 1.4;
            }

            if (Math.random() < dt * 0.9) {
              bubbles.push({
                x: fish.x + fish.dir * (fish.length * 0.45),
                y: fish.yPct * height - 2,
                vy: 11 + Math.random() * 10,
                r: 1.1 + Math.random() * 1.4,
                life: 0,
                maxLife: 0.9 + Math.random() * 0.6,
              });
            }
          }

          const bob = reducedMotion
            ? 0
            : Math.sin(timeSec * fish.bobFreq + fish.phase) * fish.bobAmp;
          drawFish(ctx, fish, reducedMotion ? 0 : timeSec, fish.yPct * height + bob);
        }

        // Tiny rising bubbles
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.life += dt;
          if (b.life >= b.maxLife) {
            bubbles.splice(i, 1);
            continue;
          }
          b.y -= b.vy * dt;
          const alpha = (1 - b.life / b.maxLife) * 0.58;
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Interactive concentric water ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.life += dt;
          if (r.life >= r.maxLife) {
            ripples.splice(i, 1);
            continue;
          }
          const t = r.life / r.maxLife;
          const radius = r.radius + (r.maxRadius - r.radius) * t;
          const alpha = (1 - t) * 0.55;

          ctx.strokeStyle = `rgba(255, 253, 246, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, radius, radius * 0.38, 0, 0, Math.PI * 2);
          ctx.stroke();

          if (t > 0.16) {
            const innerT = (t - 0.16) / 0.84;
            const innerR = r.radius + (r.maxRadius * 0.62 - r.radius) * innerT;
            ctx.strokeStyle = `rgba(255, 253, 246, ${((1 - innerT) * 0.35).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(r.x, r.y, innerR, innerR * 0.38, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  if (opacity <= 0.01) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[6] h-[144px] sm:h-[192px] md:h-[238px] min-h-[138px] max-h-[30vh] overflow-hidden select-none will-change-[opacity]"
    >
      {/* Curving Grassy Shoreline & Papercraft Bank Silhouette */}
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="gardenRiverWater" x1="0" y1="0.12" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8DCE0" stopOpacity="0.84" />
            <stop offset="35%" stopColor="#8EC8D2" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#65A5B5" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="gardenRiverSunlight" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFF7E2" stopOpacity="0" />
            <stop offset="48%" stopColor="#FFF5D9" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FFF7E2" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mossShoreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8CCA9" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#9AB48C" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id="bridgeWaterShadow" cx="50%" cy="22%" r="45%">
            <stop offset="0%" stopColor="#467E8D" stopOpacity="0.28" />
            <stop offset="70%" stopColor="#467E8D" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#467E8D" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft mossy green riverbank strip right above the water */}
        <path
          d="M0 24 Q240 6 520 26 T1040 19 T1440 27 L1440 58 L0 58 Z"
          fill="url(#mossShoreGrad)"
        />

        {/* River water basin with gentle sinusoidal upper edge */}
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38 L1440 220 L0 220 Z"
          fill="url(#gardenRiverWater)"
        />

        {/* Soft overhead bridge shadow reflection on upper center river surface */}
        <ellipse cx="720" cy="52" rx="340" ry="26" fill="url(#bridgeWaterShadow)" />

        {/* Warm golden-hour reflection across the center of the stream */}
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38 L1440 220 L0 220 Z"
          fill="url(#gardenRiverSunlight)"
        />

        {/* Crisp shoreline foam / sunlit ripple edge */}
        <path
          d="M0 36 Q220 20 480 39 T980 30 T1440 38"
          stroke="rgba(255, 253, 246, 0.74)"
          strokeWidth="2.4"
        />

        {/* Shoreline grass reeds on far left & far right edges */}
        <g stroke="#7CA371" strokeWidth="2.2" strokeLinecap="round" opacity="0.82">
          <path d="M44 36 Q40 14 33 6" />
          <path d="M51 35 Q54 12 60 5" />
          <path d="M58 37 Q64 20 71 14" />
          <path d="M1382 37 Q1376 16 1370 7" />
          <path d="M1390 36 Q1394 13 1401 6" />
          <path d="M1398 38 Q1405 21 1412 15" />
        </g>

        {/* Smooth riverbank pebbles & wildflowers along the edge */}
        <ellipse cx="96" cy="34" rx="9" ry="4" fill="#D5C8BE" fillOpacity="0.9" />
        <ellipse cx="111" cy="36" rx="5.5" ry="2.8" fill="#C4B6AC" fillOpacity="0.86" />
        <circle cx="185" cy="21" r="3.4" fill="#E88AA3" fillOpacity="0.92" />
        <circle cx="197" cy="24" r="2.6" fill="#FFF4CC" fillOpacity="0.95" />

        <ellipse cx="1318" cy="34" rx="9.5" ry="4" fill="#D5C8BE" fillOpacity="0.9" />
        <ellipse cx="1334" cy="36" rx="6" ry="2.8" fill="#C4B6AC" fillOpacity="0.86" />
        <circle cx="1238" cy="22" r="3.4" fill="#E88AA3" fillOpacity="0.92" />
        <circle cx="1225" cy="25" r="2.6" fill="#FFF4CC" fillOpacity="0.95" />

        {/* Quiet floating lily pads & lotus blossoms across the wider river */}
        <g transform="translate(152, 74)">
          <ellipse cx="0" cy="0" rx="22" ry="7.8" fill="#7DA874" fillOpacity="0.86" />
          <path d="M0 0 L18 -3.5 L15 3.5 Z" fill="#8EC8D2" />
          <circle cx="-5" cy="-4" r="5" fill="#F6B8C6" />
          <circle cx="-5" cy="-4.5" r="2.1" fill="#FFF3B8" />
        </g>
        <g transform="translate(204, 88)">
          <ellipse cx="0" cy="0" rx="14" ry="5.2" fill="#89B37F" fillOpacity="0.84" />
        </g>
        <g transform="translate(116, 134)">
          <ellipse cx="0" cy="0" rx="16" ry="5.8" fill="#78A36F" fillOpacity="0.8" />
        </g>

        <g transform="translate(1264, 78)">
          <ellipse cx="0" cy="0" rx="21" ry="7.5" fill="#7DA874" fillOpacity="0.86" />
          <path d="M0 0 L-17 -3.5 L-14 3.5 Z" fill="#8EC8D2" />
          <circle cx="4" cy="-4" r="4.8" fill="#F6B8C6" />
          <circle cx="4" cy="-4.5" r="2" fill="#FFF3B8" />
        </g>
        <g transform="translate(1214, 92)">
          <ellipse cx="0" cy="0" rx="13" ry="5" fill="#89B37F" fillOpacity="0.84" />
        </g>
        <g transform="translate(1312, 138)">
          <ellipse cx="0" cy="0" rx="15" ry="5.4" fill="#78A36F" fillOpacity="0.8" />
        </g>
      </svg>

      {/* Subtle translucent surface light band */}
      <div className="animate-river-drift absolute inset-x-[-10%] top-[24%] h-[20%] bg-[radial-gradient(ellipse_at_50%_50%,rgba(255,253,245,0.28)_0%,transparent_70%)]" />

      {/* 60fps Canvas Swimming Fish, Rising Bubbles & Interactive Water Ripples */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});

