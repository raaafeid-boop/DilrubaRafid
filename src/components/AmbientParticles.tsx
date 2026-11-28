import React, { useMemo } from 'react';

interface AmbientParticlesProps {
  celebrating: boolean;
}

interface ParticleConfig {
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  driftRot: number;
  kind: 'heart' | 'petal' | 'sparkle';
  color: string;
  opacity: number;
}

const AMBIENT_COLORS = ['#E86A82', '#F29EB0', '#D9A875', '#C9425F'];
const CELEBRATE_COLORS = ['#B92D49', '#E86A82', '#D9A875', '#F4B6C2', '#8B1E3F'];

export const AmbientParticles: React.FC<AmbientParticlesProps> = ({ celebrating }) => {
  const particles = useMemo<ParticleConfig[]>(() => {
    const count = celebrating ? 28 : 14;
    const palette = celebrating ? CELEBRATE_COLORS : AMBIENT_COLORS;

    return Array.from({ length: count }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const rand = seed / 233280;
      const rand2 = ((i * 3571 + 12345) % 99991) / 99991;
      const kind: ParticleConfig['kind'] =
        i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'petal' : celebrating ? 'sparkle' : 'heart';

      return {
        id: i,
        left: `${Math.round((i / count) * 94 + rand * 5)}%`,
        size: kind === 'sparkle' ? 10 + Math.round(rand2 * 8) : 11 + Math.round(rand * 11),
        duration: celebrating ? 5.5 + rand2 * 4.5 : 10 + rand2 * 7,
        delay: -(rand * 11),
        driftX: (rand2 - 0.5) * 70,
        driftRot: (rand - 0.5) * 320,
        kind,
        color: palette[i % palette.length],
        opacity: celebrating ? 0.85 : 0.45 + rand * 0.25,
      };
    });
  }, [celebrating]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <div
          key={`${celebrating ? 'cel' : 'amb'}-${p.id}`}
          style={
            {
              left: p.left,
              top: '-6%',
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.opacity,
              animation: `petalDrift ${p.duration}s linear ${p.delay}s infinite`,
              '--drift-x': `${p.driftX}px`,
              '--drift-rot': `${p.driftRot}deg`,
            } as React.CSSProperties
          }
          className="absolute will-change-transform"
        >
          {p.kind === 'heart' && (
            <svg viewBox="0 0 24 24" fill={p.color} className="h-full w-full drop-shadow-xs">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          )}
          {p.kind === 'petal' && (
            <svg viewBox="0 0 24 24" fill={p.color} className="h-full w-full">
              <path d="M12 2C16.5 5.5 20 10.5 18.5 16C17.2 20.5 12 22 12 22C12 22 6.8 20.5 5.5 16C4 10.5 7.5 5.5 12 2Z" />
            </svg>
          )}
          {p.kind === 'sparkle' && (
            <svg viewBox="0 0 24 24" fill="#D9A875" className="h-full w-full">
              <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
};
