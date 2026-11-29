import React, { useEffect, useRef } from 'react';

interface WeatherLayerProps {
  progress: number;
  isReuniting: boolean;
  lightsOff: boolean;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  baseVx: number;
  baseVy: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  alpha: number;
  warmTint: boolean;
  depth: number; // 0.2..1.0 depth parallax
}

interface WindWisp {
  x: number;
  yFrac: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  thickness: number;
  alpha: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export const WeatherLayer: React.FC<WeatherLayerProps> = React.memo(({
  progress,
  isReuniting,
  lightsOff,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mistWrapRef = useRef<HTMLDivElement | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const isReunitingRef = useRef(isReuniting);
  isReunitingRef.current = isReuniting;
  const lightsOffRef = useRef(lightsOff);
  lightsOffRef.current = lightsOff;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, window.innerWidth);
    let height = Math.max(320, window.innerHeight);

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Rich pool of 136 flakes; dynamically scales from calm drift to intense swirling gusts
    const MAX_FLAKES = 136;
    const flakes: SnowFlake[] = Array.from({ length: MAX_FLAKES }, (_, idx) => {
      const depth = 0.22 + ((idx * 41) % 78) / 100;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.0 + depth * 2.5,
        baseVx: 14 + depth * 26,
        baseVy: 11 + depth * 21,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 0.6 + Math.random() * 0.85,
        swayAmp: 12 + depth * 20,
        alpha: 0.26 + depth * 0.48,
        warmTint: idx % 3 !== 0,
        depth,
      };
    });

    // Flowing wind ribbons that glide across the horizon & sky during breezes/gusts
    const wisps: WindWisp[] = Array.from({ length: 14 }, (_, idx) => ({
      x: Math.random() * width,
      yFrac: 0.08 + ((idx * 0.067) % 0.82),
      len: 120 + (idx % 4) * 65,
      amp: 12 + (idx % 3) * 9,
      speed: 78 + (idx % 5) * 36,
      phase: idx * 1.17,
      thickness: 0.8 + (idx % 3) * 0.55,
      alpha: 0.14 + (idx % 4) * 0.055,
    }));

    let currentIntensity = 0.34;
    let currentWindStrength = 0.4;
    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;

      const prox = isReunitingRef.current ? 1 : clamp01(progressRef.current);

      // Autonomous organic weather wave: calm dreamy breeze -> periodic intense romantic gusts
      const calmWave = 0.5 + 0.5 * Math.sin(t * 0.21 - 0.6);
      const deepSwell = 0.5 + 0.5 * Math.sin(t * 0.095 + 1.2);
      const sharpGust = Math.pow(Math.max(0, Math.sin(t * 0.26 + 0.45)), 3.2);

      // Intensity occasionally rises high ("intense sometimes") & subtly tracks couple closeness
      const gustEnvelope = clamp01(calmWave * 0.32 + deepSwell * 0.36 + sharpGust * 0.68);
      const targetIntensity = clamp01(0.2 + prox * 0.26 + gustEnvelope * 0.64);
      const targetWind = clamp01(0.24 + gustEnvelope * 0.86);

      const smooth = 1 - Math.exp(-1.4 * dt);
      currentIntensity += (targetIntensity - currentIntensity) * smooth;
      currentWindStrength += (targetWind - currentWindStrength) * smooth;

      if (mistWrapRef.current) {
        const mistOpacity = clamp01(0.14 + prox * 0.24 + currentIntensity * 0.44);
        mistWrapRef.current.style.opacity = mistOpacity.toFixed(3);
      }

      ctx.clearRect(0, 0, width, height);

      const darkMode = lightsOffRef.current;
      // Gently shifting wind direction angle (flows mostly left-to-right with organic breeze sweeps)
      const windSweepDir = Math.cos(t * 0.11) * 0.28 + 0.88; // +0.60..+1.16
      const globalWindVx = windSweepDir * (34 + currentWindStrength * 145);
      const globalUpdraft = Math.sin(t * 0.55) * (6 + currentWindStrength * 18);

      // 1. Draw translucent flowy wind wisps / breezy silk ribbons
      if (!reducedMotion && currentWindStrength > 0.18) {
        const wispCount = Math.max(4, Math.round(wisps.length * currentIntensity));
        for (let i = 0; i < wispCount; i++) {
          const w = wisps[i];
          const flowVx = (w.speed + globalWindVx * 0.65) * (0.65 + currentWindStrength * 0.75);
          w.x += flowVx * dt;
          if (w.x - w.len > width + 60) {
            w.x = -w.len - 40;
          } else if (w.x + w.len < -60) {
            w.x = width + w.len + 40;
          }

          const baseY =
            w.yFrac * height +
            Math.sin(t * 0.85 + w.phase) * w.amp * (0.8 + currentWindStrength * 0.6);
          const waveY1 =
            baseY - Math.sin(t * 1.4 + w.phase) * (w.amp * 0.85);
          const waveY2 =
            baseY + Math.cos(t * 1.15 + w.phase) * (w.amp * 0.85);

          const wispAlpha =
            w.alpha * clamp01(0.3 + currentWindStrength * 0.95) * (darkMode ? 0.55 : 0.85);
          if (wispAlpha <= 0.01) continue;

          const grad = ctx.createLinearGradient(w.x, baseY, w.x + w.len, baseY);
          const rgb = darkMode ? '255, 236, 212' : '255, 252, 248';
          grad.addColorStop(0, `rgba(${rgb}, 0)`);
          grad.addColorStop(0.28, `rgba(${rgb}, ${(wispAlpha * 0.75).toFixed(3)})`);
          grad.addColorStop(0.65, `rgba(${rgb}, ${wispAlpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = w.thickness + currentWindStrength * 0.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(w.x, baseY);
          ctx.bezierCurveTo(
            w.x + w.len * 0.34,
            waveY1,
            w.x + w.len * 0.68,
            waveY2,
            w.x + w.len,
            baseY + Math.sin(t * 0.9 + w.phase) * 6
          );
          ctx.stroke();
        }
      }

      // 2. Draw flowing wind-borne snowfall & swirling frost petals
      const activeCount = Math.max(14, Math.round(MAX_FLAKES * currentIntensity));
      for (let i = 0; i < activeCount; i++) {
        const f = flakes[i];
        let localVx = 0;
        let localVy = f.baseVy;

        if (!reducedMotion) {
          // Spatially coherent curl-like wind streamline so nearby flakes move together in waves
          const spatialWave = Math.sin(f.y * 0.0075 - t * 1.35 + f.x * 0.0032 + f.swayPhase);
          const swirlX = Math.cos(t * f.swayFreq + f.swayPhase) * f.swayAmp;
          const swirlY = spatialWave * (7 + currentWindStrength * 14);

          localVx =
            (f.baseVx * 0.45 + globalWindVx) * (0.45 + f.depth * 0.75) + swirlX;
          localVy =
            f.baseVy * (0.78 + currentIntensity * 0.28) +
            globalUpdraft * (0.4 + f.depth * 0.6) +
            swirlY;

          f.x += localVx * dt;
          f.y += localVy * dt;

          if (f.y > height + 16) {
            f.y = -12;
            f.x = Math.random() * width;
          } else if (f.y < -18) {
            f.y = height + 12;
          }
          if (f.x > width + 18) {
            f.x = -14;
            f.y = Math.random() * height;
          } else if (f.x < -18) {
            f.x = width + 14;
            f.y = Math.random() * height;
          }
        }

        const tailFade =
          i > activeCount - 10 ? clamp01((activeCount - i) / 10) : 1;
        const opacity =
          f.alpha * tailFade * clamp01(0.42 + currentIntensity * 0.62);

        if (opacity <= 0.01) continue;

        // Soft luminous bokeh halo on closer flakes
        if (f.r > 1.85) {
          ctx.fillStyle = darkMode
            ? f.warmTint
              ? `rgba(255, 236, 206, ${(opacity * 0.28).toFixed(3)})`
              : `rgba(232, 238, 255, ${(opacity * 0.25).toFixed(3)})`
            : f.warmTint
              ? `rgba(255, 246, 238, ${(opacity * 0.34).toFixed(3)})`
              : `rgba(255, 255, 255, ${(opacity * 0.34).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Elongated flowing wind-streak during intense gusts
        const speedMag = Math.hypot(localVx, localVy);
        if (!reducedMotion && currentWindStrength > 0.45 && speedMag > 55) {
          const streakFactor = (currentWindStrength - 0.45) * 0.14 * f.depth;
          const tailX = f.x - localVx * streakFactor;
          const tailY = f.y - localVy * streakFactor;
          ctx.strokeStyle = darkMode
            ? `rgba(255, 246, 232, ${(opacity * 0.48).toFixed(3)})`
            : `rgba(255, 253, 250, ${(opacity * 0.56).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, f.r * 1.15);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(f.x, f.y);
          ctx.stroke();
        }

        // Soft snowflake core
        ctx.fillStyle = darkMode
          ? f.warmTint
            ? `rgba(255, 244, 224, ${opacity.toFixed(3)})`
            : `rgba(244, 246, 255, ${opacity.toFixed(3)})`
          : f.warmTint
            ? `rgba(255, 251, 246, ${Math.min(0.92, opacity * 1.14).toFixed(3)})`
            : `rgba(255, 255, 255, ${Math.min(0.9, opacity * 1.12).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[7] overflow-hidden select-none"
    >
      {/* Sweeping Atmospheric Mist Ribbons synced autonomously with wind gust intensity */}
      <div
        ref={mistWrapRef}
        style={{ opacity: 0.3 }}
        className="absolute inset-0 will-change-[opacity]"
      >
        <div
          className={`animate-river-drift absolute -left-[16%] bottom-[14%] h-48 w-[132%] sm:h-64 ${
            lightsOff
              ? 'bg-[radial-gradient(closest-side,rgba(255,228,208,0.14)_0%,rgba(210,188,224,0.06)_52%,transparent_100%)]'
              : 'bg-[radial-gradient(closest-side,rgba(255,250,245,0.56)_0%,rgba(255,236,226,0.24)_54%,transparent_100%)]'
          }`}
          style={{ animationDuration: '16s' }}
        />
        <div
          className={`animate-river-drift absolute -right-[14%] top-[20%] h-52 w-[128%] sm:h-72 ${
            lightsOff
              ? 'bg-[radial-gradient(closest-side,rgba(248,214,196,0.1)_0%,rgba(196,176,220,0.05)_56%,transparent_100%)]'
              : 'bg-[radial-gradient(closest-side,rgba(255,248,242,0.48)_0%,rgba(252,226,220,0.2)_56%,transparent_100%)]'
          }`}
          style={{ animationDuration: '21s', animationDelay: '-8s' }}
        />
      </div>

      {/* 60fps Flowy Wind & Swirling Snowfall Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
