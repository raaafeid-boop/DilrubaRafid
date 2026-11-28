import React, { useEffect, useRef } from 'react';

interface ReunionConfettiProps {
  active: boolean;
  burstKey: number;
  originElementRef: React.RefObject<HTMLDivElement | null>;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'ribbon' | 'heart' | 'petal' | 'sparkle';
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
}

const PALETTE = [
  '#A6264B', // romantic burgundy
  '#E56B84', // rose pink
  '#F4B0BF', // soft blush
  '#DFB17B', // champagne gold
  '#F5D9B2', // warm pearl gold
  '#FFFDF9', // ivory paper
];

function drawHeart(ctx: CanvasRenderingContext2D, size: number) {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(0, -s * 0.35, -s, -s * 0.35, -s, s * 0.25);
  ctx.bezierCurveTo(-s, s * 0.75, 0, s * 1.05, 0, s * 1.25);
  ctx.bezierCurveTo(0, s * 1.05, s, s * 0.75, s, s * 0.25);
  ctx.bezierCurveTo(s, -s * 0.35, 0, -s * 0.35, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawSparkle(ctx: CanvasRenderingContext2D, size: number) {
  const outer = size * 0.65;
  const inner = size * 0.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, size: number) {
  const r = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.85, -r * 0.4, r * 0.85, r * 0.65, 0, r);
  ctx.bezierCurveTo(-r * 0.85, r * 0.65, -r * 0.85, -r * 0.4, 0, -r);
  ctx.closePath();
  ctx.fill();
}

export const ReunionConfetti: React.FC<ReunionConfettiProps> = ({
  active,
  burstKey,
  originElementRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const rect = originElementRef.current?.getBoundingClientRect();
    const originX = rect ? rect.left + rect.width * 0.5 : width * 0.5;
    const originY = rect ? rect.top + rect.height * 0.52 : height * 0.42;

    const particles: ConfettiParticle[] = [];

    const spawnWave = (count: number, speedScale: number) => {
      const shapes: ConfettiParticle['shape'][] = ['ribbon', 'heart', 'petal', 'sparkle'];
      for (let i = 0; i < count; i++) {
        // Biased upward & outward fan so confetti arcs gracefully across the sky
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = (210 + Math.random() * 410) * speedScale;
        const shape = shapes[i % shapes.length];
        particles.push({
          x: originX + (Math.random() - 0.5) * 32,
          y: originY + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60 * speedScale,
          size: shape === 'sparkle' ? 6 + Math.random() * 6 : 7 + Math.random() * 7,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          shape,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 6,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 3 + Math.random() * 5,
          gravity: shape === 'petal' || shape === 'sparkle' ? 145 : 230,
          drag: shape === 'petal' ? 2.1 : 1.65,
          age: 0,
          life: 2.8 + Math.random() * 1.8,
        });
      }
    };

    spawnWave(80, 1.0);
    const wave2Timer = window.setTimeout(() => {
      spawnWave(45, 0.85);
    }, 240);

    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles.splice(i, 1);
          continue;
        }

        const dragFactor = Math.exp(-p.drag * dt);
        p.vx *= dragFactor;
        p.vy = p.vy * dragFactor + p.gravity * dt;

        // Gentle side sway for petals and ribbons
        const sway = Math.sin(p.age * 4.5 + p.tilt) * 28 * dt;
        p.x += p.vx * dt + sway;
        p.y += p.vy * dt;
        p.rotation += p.rotationSpeed * dt;
        p.tilt += p.tiltSpeed * dt;

        const lifeProgress = p.age / p.life;
        const alpha =
          lifeProgress < 0.1
            ? lifeProgress / 0.1
            : lifeProgress > 0.65
              ? Math.max(0, 1 - (lifeProgress - 0.65) / 0.35)
              : 1;

        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const flutterScaleX = p.shape === 'sparkle' ? 1 : 0.35 + 0.65 * Math.abs(Math.cos(p.tilt));
        ctx.scale(flutterScaleX, 1);
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
        } else if (p.shape === 'heart') {
          drawHeart(ctx, p.size);
        } else if (p.shape === 'petal') {
          drawPetal(ctx, p.size);
        } else {
          drawSparkle(ctx, p.size);
        }

        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      window.clearTimeout(wave2Timer);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, burstKey, originElementRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
};
