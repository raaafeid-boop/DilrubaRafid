import React, { useEffect, useRef } from 'react';

interface Part1GardenBackdropProps {
  progress: number;
  opacity: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface BirdFlightConfig {
  id: number;
  topPct: number;
  durationSec: number;
  delaySec: number;
  scale: number;
  flapDurationSec: number;
  direction: 'right' | 'left';
  bodyColor: string;
  wingColor: string;
  bellyColor: string;
}

const SKY_BIRDS: BirdFlightConfig[] = [
  {
    id: 1,
    topPct: 15,
    durationSec: 26,
    delaySec: -4,
    scale: 1.06,
    flapDurationSec: 0.92,
    direction: 'right',
    bodyColor: '#FFFDF9',
    wingColor: '#F3EAE2',
    bellyColor: '#EBD9CE',
  },
  {
    id: 2,
    topPct: 18.5,
    durationSec: 26,
    delaySec: -5.6,
    scale: 0.88,
    flapDurationSec: 0.84,
    direction: 'right',
    bodyColor: '#FFFDF9',
    wingColor: '#EFE4DB',
    bellyColor: '#E5CFC3',
  },
  {
    id: 3,
    topPct: 13.5,
    durationSec: 30,
    delaySec: -11,
    scale: 0.74,
    flapDurationSec: 0.98,
    direction: 'right',
    bodyColor: '#8B626A',
    wingColor: '#724D55',
    bellyColor: '#D6B9B4',
  },
  {
    id: 4,
    topPct: 23,
    durationSec: 32,
    delaySec: -15,
    scale: 0.92,
    flapDurationSec: 0.88,
    direction: 'left',
    bodyColor: '#7D545E',
    wingColor: '#66414B',
    bellyColor: '#DEC4BE',
  },
  {
    id: 5,
    topPct: 26,
    durationSec: 32,
    delaySec: -16.6,
    scale: 0.78,
    flapDurationSec: 0.96,
    direction: 'left',
    bodyColor: '#8E646D',
    wingColor: '#754F58',
    bellyColor: '#E5CEC7',
  },
];

export const Part1GardenBackdrop: React.FC<Part1GardenBackdropProps> = React.memo(({
  progress,
  opacity,
}) => {
  const sunGlowRef = useRef<HTMLDivElement>(null);
  const cloudsRef = useRef<HTMLDivElement>(null);
  const birdsRef = useRef<HTMLDivElement>(null);
  const farHillRef = useRef<SVGSVGElement>(null);
  const mandapRef = useRef<HTMLDivElement>(null);
  const midMeadowRef = useRef<SVGSVGElement>(null);
  const nearSlopeRef = useRef<SVGSVGElement>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;

  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const onPointerMove = (e: PointerEvent) => {
      if (opacityRef.current <= 0.02) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetRef.current = { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1) };
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (opacityRef.current <= 0.02) return;
      if (e.gamma === null || e.beta === null) return;
      const nx = clamp(e.gamma / 28, -1, 1);
      const ny = clamp((e.beta - 35) / 28, -1, 1);
      targetRef.current = { x: nx, y: ny };
    };

    let rafId = 0;
    const tick = () => {
      if (opacityRef.current > 0.01) {
        currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.08;
        currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.08;
        const px = currentRef.current.x;
        const py = currentRef.current.y;
        const p = progressRef.current;

        if (sunGlowRef.current) {
          sunGlowRef.current.style.transform = `translate3d(${(-px * 8).toFixed(1)}px, ${(lerpNum(26, -12, p) - py * 5).toFixed(1)}px, 0) scale(${(0.86 + p * 0.28).toFixed(3)})`;
        }
        if (cloudsRef.current) {
          cloudsRef.current.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${(py * 6).toFixed(1)}px, 0)`;
        }
        if (birdsRef.current) {
          birdsRef.current.style.transform = `translate3d(${(px * 9).toFixed(1)}px, ${(py * 4).toFixed(1)}px, 0)`;
        }
        if (farHillRef.current) {
          farHillRef.current.style.transform = `translate3d(${(px * 6).toFixed(1)}px, ${(py * 3).toFixed(1)}px, 0)`;
        }
        if (mandapRef.current) {
          mandapRef.current.style.transform = `translate3d(calc(-50% + ${(px * 10).toFixed(1)}px), ${(py * 4).toFixed(1)}px, 0)`;
        }
        if (midMeadowRef.current) {
          midMeadowRef.current.style.transform = `translate3d(${(px * 13).toFixed(1)}px, ${(py * 5).toFixed(1)}px, 0)`;
        }
        if (nearSlopeRef.current) {
          nearSlopeRef.current.style.transform = `translate3d(${(px * 20).toFixed(1)}px, ${(py * 7).toFixed(1)}px, 0)`;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    };
  }, []);

  if (opacity <= 0.01) return null;

  const sunWarmth = 0.25 + progress * 0.75;

  return (
    <div
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-[4] overflow-hidden select-none will-change-[opacity]"
    >
      {/* Rising Golden-Hour Sun Glow behind Mandap (smooth radial-gradient, zero blur pass) */}
      <div
        ref={sunGlowRef}
        style={{
          opacity: sunWarmth,
          transform: `translate3d(0px, ${lerpNum(26, -12, progress)}px, 0) scale(${0.86 + progress * 0.28})`,
        }}
        className="absolute bottom-[40%] sm:bottom-[42%] left-1/2 h-80 w-80 sm:h-[420px] sm:w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,244,214,0.88)_0%,rgba(255,214,176,0.46)_38%,rgba(255,214,176,0.12)_60%,transparent_76%)] will-change-transform"
      />

      {/* Soft Drifting Papercraft Clouds with Subtle Mouse / Tilt Parallax */}
      <div
        ref={cloudsRef}
        className="absolute inset-x-0 top-0 h-[44%] will-change-transform"
      >
        <svg
          viewBox="0 0 1440 320"
          preserveAspectRatio="xMidYMin slice"
          className="h-full w-full"
          fill="none"
        >
          <g className="animate-float-slow" style={{ animationDuration: '12s' }}>
            <path
              d="M90 124C90 107 104 94 121 94C126 78 141 67 159 67C180 67 197 82 200 102C214 103 225 114 225 128C225 142 214 152 199 152H116C101 152 90 140 90 124Z"
              fill="#FFFDF9"
              fillOpacity="0.72"
            />
          </g>

          <g
            className="animate-float-slow"
            style={{ animationDuration: '14s', animationDelay: '-4s' }}
          >
            <path
              d="M1140 108C1140 94 1152 83 1166 83C1173 66 1190 55 1210 55C1233 55 1252 71 1256 93C1272 95 1284 107 1284 122C1284 136 1272 146 1257 146H1166C1151 146 1140 132 1140 108Z"
              fill="#FFFDF9"
              fillOpacity="0.68"
            />
          </g>

          <g
            className="animate-float-slow"
            style={{ animationDuration: '16s', animationDelay: '-7s' }}
          >
            <path
              d="M360 176C360 165 369 156 381 156C386 144 398 136 412 136C429 136 443 149 445 165C456 167 464 176 464 186C464 196 455 204 443 204H379C368 204 360 192 360 176Z"
              fill="#FFF6F0"
              fillOpacity="0.56"
            />
          </g>

          <g
            className="animate-float-slow"
            style={{ animationDuration: '15s', animationDelay: '-2s' }}
          >
            <path
              d="M930 168C930 156 940 146 953 146C959 133 972 124 988 124C1007 124 1022 138 1025 156C1037 158 1046 167 1046 179C1046 190 1037 199 1025 199H952C940 199 930 185 930 168Z"
              fill="#FFF8F3"
              fillOpacity="0.58"
            />
          </g>
        </svg>
      </div>

      {/* Graceful Realistic Gliding Doves & Songbirds with Articulated Feathered Wings */}
      <div
        ref={birdsRef}
        className="absolute inset-x-0 top-0 h-[42%] overflow-hidden will-change-transform"
      >
        {SKY_BIRDS.map((b) => (
          <div
            key={b.id}
            style={{
              top: `${b.topPct}%`,
              left: 0,
              animationDuration: `${b.durationSec}s`,
              animationDelay: `${b.delaySec}s`,
            }}
            className={`${
              b.direction === 'left' ? 'animate-sky-glide-left' : 'animate-sky-glide'
            } absolute will-change-transform`}
          >
            <div style={{ transform: `scale(${b.scale})` }}>
              <svg viewBox="0 0 56 36" className="h-6 w-10 sm:h-7 sm:w-12 drop-shadow-[0_2px_3px_rgba(92,48,58,0.14)]" fill="none">
                {/* Far Wing (slightly higher & softer tone) */}
                <g
                  className="animate-bird-wing-far"
                  style={{ animationDuration: `${b.flapDurationSec}s` }}
                >
                  <path
                    d="M27 20 C23 11, 16 5, 11 4 C14 9, 17 14, 21 19 Z"
                    fill={b.wingColor}
                    fillOpacity="0.88"
                  />
                </g>

                {/* Fanned Feathered Tail */}
                <path
                  d="M17 21 L5 18.5 L8 21.2 L4.5 23.5 L17 23 Z"
                  fill={b.wingColor}
                />

                {/* Streamlined Bird Body, Chest, Neck, Head & Slender Beak */}
                <path
                  d="M15 21.5 C20 18.5, 29 18, 35 19.5 C38 17.2, 41.5 16.5, 43.8 18 C45 18.8, 45.2 20.4, 44 21.6 C41.5 23.8, 35.5 25.4, 27 25.2 C21.5 25, 17.5 23.6, 15 21.5 Z"
                  fill={b.bodyColor}
                />
                {/* Soft sunlit underside / breast shading */}
                <path
                  d="M20 22.8 C25 24.5, 34 24.4, 40.5 22 C37.5 24.4, 29.5 25.5, 20 22.8 Z"
                  fill={b.bellyColor}
                  fillOpacity="0.85"
                />
                {/* Delicate Beak & Tiny Eye */}
                <polygon points="44.2,18.7 48.2,19.8 44.1,20.7" fill="#D59B6B" />
                <circle cx="42.1" cy="18.9" r="0.75" fill="#2F2126" />

                {/* Near Articulated Wing with Swept Primary Feathers */}
                <g
                  className="animate-bird-wing"
                  style={{ animationDuration: `${b.flapDurationSec}s` }}
                >
                  <path
                    d="M31 20.5 C28 11, 20 3.5, 12 2.5 C13.5 6, 15 9.2, 16.2 11.4 C14.5 11, 13.8 11.5, 15.6 13.8 C17.4 16, 20.8 19.5, 24.5 21.2 Z"
                    fill={b.bodyColor}
                    stroke={b.wingColor}
                    strokeWidth="0.6"
                  />
                  {/* Subtle primary wing feather accent */}
                  <path
                    d="M15 6.5 Q22 12 26.5 19.2"
                    stroke={b.wingColor}
                    strokeWidth="0.75"
                    strokeLinecap="round"
                    strokeOpacity="0.65"
                  />
                </g>
              </svg>
            </div>
          </div>
        ))}
      </div>

      {/* Lush Back Garden: Layered Hills + Garden Cypresses, Rose Hedges, Flowering Trees + Center Wedding Mandap */}
      <div className="absolute inset-x-0 bottom-0 h-[72%] sm:h-[75%]">
        {/* Far Papercraft Garden Hill + Distant Cypress & Tree Silhouettes */}
        <svg
          ref={farHillRef}
          viewBox="0 0 1440 440"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[94%] w-[108%] will-change-transform"
          fill="none"
        >
          {/* Distant sage-blush garden hill */}
          <path
            d="M0 184 Q240 124 540 164 T1060 152 T1440 180 L1440 440 L0 440 Z"
            fill="#E3DCD2"
            fillOpacity="0.68"
          />
          <path
            d="M0 184 Q240 124 540 164 T1060 152 T1440 180"
            stroke="rgba(255,255,255,0.68)"
            strokeWidth="2"
          />

          {/* Distant soft cypress & rounded garden trees along far ridge */}
          <ellipse cx="148" cy="140" rx="20" ry="42" fill="#B6C6B1" fillOpacity="0.62" />
          <ellipse cx="192" cy="148" rx="15" ry="30" fill="#C4D1BE" fillOpacity="0.58" />
          <circle cx="290" cy="146" r="24" fill="#C8D3BE" fillOpacity="0.55" />
          <ellipse cx="1270" cy="144" rx="19" ry="40" fill="#B6C6B1" fillOpacity="0.62" />
          <ellipse cx="1225" cy="152" rx="14" ry="28" fill="#C4D1BE" fillOpacity="0.58" />
          <circle cx="1135" cy="150" r="22" fill="#C8D3BE" fillOpacity="0.55" />
        </svg>

        {/* Distant Center Wedding Mandap / Floral Arch Silhouette nestled in the garden */}
        <div
          ref={mandapRef}
          style={{
            transform: 'translate3d(-50%, 0, 0)',
            opacity: 0.54 + progress * 0.4,
          }}
          className="absolute bottom-[43%] sm:bottom-[45%] left-1/2 w-[185px] sm:w-[245px] md:w-[275px] will-change-transform"
        >
          <svg viewBox="0 0 240 190" className="h-auto w-full" fill="none">
            <defs>
              <radialGradient id="mandapGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#FFF7DC" stopOpacity={0.75 + progress * 0.25} />
                <stop offset="55%" stopColor="#FAD5B0" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FAD5B0" stopOpacity="0" />
              </radialGradient>
            </defs>

            <ellipse cx="120" cy="108" rx="68" ry="62" fill="url(#mandapGlow)" />

            {/* Left & Right Papercraft Arch Pillars with climbing garden greenery */}
            <rect x="52" y="72" width="12" height="106" rx="4" fill="#E3C3BC" stroke="#FFFDF9" strokeWidth="1.2" />
            <rect x="176" y="72" width="12" height="106" rx="4" fill="#E3C3BC" stroke="#FFFDF9" strokeWidth="1.2" />
            <rect x="38" y="172" width="164" height="10" rx="4" fill="#DFBBB4" />

            {/* Garden hedge bushes flanking the mandap */}
            <circle cx="34" cy="166" r="16" fill="#A9BF9F" fillOpacity="0.82" />
            <circle cx="20" cy="171" r="12" fill="#B9CCB0" fillOpacity="0.82" />
            <circle cx="206" cy="166" r="16" fill="#A9BF9F" fillOpacity="0.82" />
            <circle cx="220" cy="171" r="12" fill="#B9CCB0" fillOpacity="0.82" />
            <circle cx="32" cy="162" r="3" fill="#E88AA3" />
            <circle cx="208" cy="162" r="3" fill="#E88AA3" />

            {/* Curved Floral Arch & Mandap Crown */}
            <path
              d="M52 76 C52 28, 188 28, 188 76"
              stroke="#D9ACA5"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M52 76 C52 28, 188 28, 188 76"
              stroke="#FFFDF9"
              strokeOpacity="0.65"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            <circle cx="120" cy="37" r="8" fill="#E79AAE" />
            <circle cx="105" cy="41" r="6" fill="#F2BEC9" />
            <circle cx="135" cy="41" r="6" fill="#F2BEC9" />
            <circle cx="62" cy="70" r="6" fill="#E79AAE" />
            <circle cx="178" cy="70" r="6" fill="#E79AAE" />
            <circle cx="80" cy="51" r="5" fill="#DFB68C" />
            <circle cx="160" cy="51" r="5" fill="#DFB68C" />

            <path
              d="M64 74 Q120 96 176 74"
              stroke="#DFB68C"
              strokeWidth="2.2"
              strokeDasharray="3 4"
            />
            <circle cx="120" cy="85" r="3" fill="#FFF7D6" opacity={0.6 + progress * 0.4} />
            <circle cx="94" cy="81" r="2.2" fill="#FFF7D6" opacity={0.5 + progress * 0.45} />
            <circle cx="146" cy="81" r="2.2" fill="#FFF7D6" opacity={0.5 + progress * 0.45} />
          </svg>
        </div>

        {/* Mid Garden Meadow + Flowering Rose Bushes & Blossoming Garden Trees */}
        <svg
          ref={midMeadowRef}
          viewBox="0 0 1440 360"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[76%] w-[108%] will-change-transform"
          fill="none"
        >
          {/* Soft sage-meadow back slope */}
          <path
            d="M0 138 Q360 186 720 142 T1440 132 L1440 360 L0 360 Z"
            fill="#DCE2D2"
            fillOpacity="0.65"
          />
          <path
            d="M0 138 Q360 186 720 142 T1440 132"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="2"
          />

          {/* Left blossoming garden tree + lush rose hedges */}
          <rect x="86" y="106" width="12" height="60" rx="5" fill="#9E7B6E" fillOpacity="0.72" />
          <circle cx="92" cy="88" r="36" fill="#A6BC9B" fillOpacity="0.78" />
          <circle cx="64" cy="100" r="24" fill="#B5C9AB" fillOpacity="0.78" />
          <circle cx="122" cy="98" r="26" fill="#9AB28E" fillOpacity="0.74" />
          {/* Blossom flowers in left garden tree */}
          <circle cx="78" cy="78" r="4.5" fill="#F2AEBE" />
          <circle cx="106" cy="86" r="5" fill="#F6C3CF" />
          <circle cx="66" cy="104" r="4" fill="#E88AA3" />
          <circle cx="118" cy="105" r="4" fill="#F2AEBE" />
          {/* Realistic perched songbird on left garden branch */}
          <g transform="translate(128, 66)">
            <line x1="7" y1="10" x2="6.5" y2="14" stroke="#6E4E46" strokeWidth="1" strokeLinecap="round" />
            <line x1="10" y1="10" x2="10.2" y2="14" stroke="#6E4E46" strokeWidth="1" strokeLinecap="round" />
            <path d="M2 7 L-5 3.5 L-4 6.5 L2 8.8 Z" fill="#6F444E" />
            <ellipse cx="7.8" cy="7.4" rx="6" ry="4.1" fill="#8D5A64" />
            <path d="M5 9.2 C7.8 11.4, 12 10.6, 13.4 7.8 C11.5 9.2, 8 9.6, 5 9.2 Z" fill="#F2DAD3" />
            <path d="M3.5 6.8 C6.5 4.8, 10 5.4, 10.8 7.6 C8.5 8.8, 5.2 8.4, 3.5 6.8 Z" fill="#6D434D" />
            <circle cx="12.5" cy="4.4" r="3.1" fill="#8D5A64" />
            <polygon points="15.2,3.8 18.6,4.6 15.2,5.6" fill="#DDA771" />
            <circle cx="13.4" cy="4" r="0.65" fill="#23181B" />
          </g>

          {/* Right blossoming garden tree + lush rose hedges */}
          <rect x="1340" y="104" width="12" height="60" rx="5" fill="#9E7B6E" fillOpacity="0.72" />
          <circle cx="1346" cy="86" r="36" fill="#A6BC9B" fillOpacity="0.78" />
          <circle cx="1318" cy="96" r="25" fill="#B5C9AB" fillOpacity="0.78" />
          <circle cx="1374" cy="98" r="24" fill="#9AB28E" fillOpacity="0.74" />
          <circle cx="1332" cy="78" r="4.5" fill="#F2AEBE" />
          <circle cx="1358" cy="88" r="5" fill="#F6C3CF" />
          <circle cx="1320" cy="102" r="4" fill="#E88AA3" />
          {/* Realistic perched songbird on right garden branch */}
          <g transform="translate(1302, 64) scale(-1, 1)">
            <line x1="7" y1="10" x2="6.5" y2="14" stroke="#6E4E46" strokeWidth="1" strokeLinecap="round" />
            <line x1="10" y1="10" x2="10.2" y2="14" stroke="#6E4E46" strokeWidth="1" strokeLinecap="round" />
            <path d="M2 7 L-5 3.5 L-4 6.5 L2 8.8 Z" fill="#6F444E" />
            <ellipse cx="7.8" cy="7.4" rx="6" ry="4.1" fill="#8D5A64" />
            <path d="M5 9.2 C7.8 11.4, 12 10.6, 13.4 7.8 C11.5 9.2, 8 9.6, 5 9.2 Z" fill="#F2DAD3" />
            <path d="M3.5 6.8 C6.5 4.8, 10 5.4, 10.8 7.6 C8.5 8.8, 5.2 8.4, 3.5 6.8 Z" fill="#6D434D" />
            <circle cx="12.5" cy="4.4" r="3.1" fill="#8D5A64" />
            <polygon points="15.2,3.8 18.6,4.6 15.2,5.6" fill="#DDA771" />
            <circle cx="13.4" cy="4" r="0.65" fill="#23181B" />
          </g>

          {/* Curved blooming garden shrubs across the mid meadow */}
          <circle cx="215" cy="156" r="22" fill="#9BB392" fillOpacity="0.72" />
          <circle cx="242" cy="162" r="17" fill="#AEC3A5" fillOpacity="0.72" />
          <circle cx="212" cy="150" r="3.5" fill="#E88AA3" />
          <circle cx="236" cy="156" r="3.5" fill="#F5C7D2" />

          <circle cx="1220" cy="152" r="22" fill="#9BB392" fillOpacity="0.72" />
          <circle cx="1192" cy="158" r="17" fill="#AEC3A5" fillOpacity="0.72" />
          <circle cx="1224" cy="146" r="3.5" fill="#E88AA3" />
          <circle cx="1198" cy="152" r="3.5" fill="#F5C7D2" />
        </svg>

        {/* Near Foreground Garden Slope + Soft Wildflowers */}
        <svg
          ref={nearSlopeRef}
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="absolute inset-x-[-4%] bottom-0 h-[52%] w-[108%] will-change-transform"
          fill="none"
        >
          <path
            d="M0 116 Q280 78 720 110 T1440 98 L1440 280 L0 280 Z"
            fill="#E5D5CE"
            fillOpacity="0.58"
          />
          <path
            d="M0 116 Q280 78 720 110 T1440 98"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2"
          />
          {/* Subtle garden wildflowers & foliage tufts along foreground crest */}
          <circle cx="165" cy="105" r="4" fill="#E88AA3" fillOpacity="0.8" />
          <circle cx="182" cy="109" r="3" fill="#FFF2C6" fillOpacity="0.85" />
          <circle cx="420" cy="99" r="3.5" fill="#F29EB0" fillOpacity="0.75" />
          <circle cx="1025" cy="104" r="3.5" fill="#F29EB0" fillOpacity="0.75" />
          <circle cx="1265" cy="101" r="4" fill="#E88AA3" fillOpacity="0.8" />
          <circle cx="1284" cy="106" r="3" fill="#FFF2C6" fillOpacity="0.85" />
        </svg>
      </div>
    </div>
  );
});

