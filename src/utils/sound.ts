// Lush romantic Web Audio synthesizer: celesta/harp plucks, warm pad swell, and stereo shimmer reverb

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let lastStepTime = 0;

function ensureAudio(): { ctx: AudioContext; bus: AudioNode } | null {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    // Master warm filter + dreamy stereo echo/reverb network
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.72;

    const warmthFilter = audioCtx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 3200;
    warmthFilter.Q.value = 0.5;

    const dryGain = audioCtx.createGain();
    dryGain.gain.value = 0.8;

    const delayL = audioCtx.createDelay(1.0);
    delayL.delayTime.value = 0.17;
    const delayR = audioCtx.createDelay(1.0);
    delayR.delayTime.value = 0.25;

    const feedbackL = audioCtx.createGain();
    feedbackL.gain.value = 0.28;
    const feedbackR = audioCtx.createGain();
    feedbackR.gain.value = 0.24;

    const wetFilter = audioCtx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1800;

    const wetGain = audioCtx.createGain();
    wetGain.gain.value = 0.34;

    const merger = audioCtx.createChannelMerger(2);

    masterGain.connect(warmthFilter);
    warmthFilter.connect(dryGain);
    dryGain.connect(audioCtx.destination);

    // Cross-fed warm shimmer delay
    warmthFilter.connect(delayL);
    warmthFilter.connect(delayR);
    delayL.connect(feedbackL);
    feedbackL.connect(delayR);
    delayR.connect(feedbackR);
    feedbackR.connect(delayL);

    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(wetFilter);
    wetFilter.connect(wetGain);
    wetGain.connect(audioCtx.destination);

    masterBus = masterGain;
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return masterBus ? { ctx: audioCtx, bus: masterBus } : null;
}

// Dreamy Fmaj9 / Lydian harp scale ascending as the couple gets closer
const ROMANTIC_SCALE = [
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
];

function playHarpPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  peakGain: number,
  duration: number
) {
  // Fundamental warm triangle + soft sine overtone
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const noteGain = ctx.createGain();

  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startTime);

  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.24, startTime);
  overtoneGain.gain.exponentialRampToValueAtTime(0.02, startTime + duration * 0.45);

  noteGain.gain.setValueAtTime(0.0001, startTime);
  noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.014);
  noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.35, startTime + duration * 0.25);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc1.connect(noteGain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(noteGain);
  noteGain.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.03);
  osc2.stop(startTime + duration + 0.03);
}

export function playStepChime(progress: number, enabled: boolean): void {
  if (!enabled) return;
  const audio = ensureAudio();
  if (!audio) return;

  const { ctx, bus } = audio;
  const now = ctx.currentTime;

  // Prevent overlapping buzz on rapid taps/holds
  if (now - lastStepTime < 0.085) return;
  lastStepTime = now;

  try {
    const index = Math.min(
      ROMANTIC_SCALE.length - 1,
      Math.max(0, Math.floor(progress * ROMANTIC_SCALE.length))
    );
    const freq = ROMANTIC_SCALE[index];

    playHarpPluck(ctx, bus, freq, now, 0.07, 0.55);

    // Add a delicate fifth shimmer note as they pass halfway
    if (progress > 0.45) {
      const harmony = ROMANTIC_SCALE[Math.min(ROMANTIC_SCALE.length - 1, index + 2)];
      playHarpPluck(ctx, bus, harmony, now + 0.03, 0.028, 0.48);
    }
  } catch {
    // Ignore Web Audio policy errors
  }
}

export function playReunionChord(enabled: boolean): void {
  if (!enabled) return;
  const audio = ensureAudio();
  if (!audio) return;

  const { ctx, bus } = audio;
  const now = ctx.currentTime;

  try {
    // 1. Warm lush string-pad swell underneath (Fmaj9 chord)
    const padNotes = [174.61, 261.63, 329.63, 440.0]; // F3, C4, E4, A4
    padNotes.forEach((freq) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const padGain = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, now);
      oscB.frequency.setValueAtTime(freq * 1.003, now); // gentle warm chorus detune

      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.25;

      padGain.gain.setValueAtTime(0.0001, now);
      padGain.gain.linearRampToValueAtTime(0.042, now + 0.45);
      padGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

      oscA.connect(padGain);
      oscB.connect(oscBGain);
      oscBGain.connect(padGain);
      padGain.connect(bus);

      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + 3.5);
      oscB.stop(now + 3.5);
    });

    // 2. Ascending romantic harp glissando into Fmaj9 resolution
    const glissando = [
      349.23, // F4
      440.0,  // A4
      523.25, // C5
      659.25, // E5
      783.99, // G5
      880.0,  // A5
      1046.5, // C6
      1318.5, // E6
      1396.91, // F6
    ];

    glissando.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const isFinale = idx >= glissando.length - 2;
      playHarpPluck(
        ctx,
        bus,
        freq,
        start,
        isFinale ? 0.068 : 0.055,
        isFinale ? 2.4 : 1.55
      );
    });
  } catch {
    // Ignore Web Audio policy errors
  }
}

export function playBlessingChime(enabled: boolean): void {
  if (!enabled) return;
  const audio = ensureAudio();
  if (!audio) return;

  const { ctx, bus } = audio;
  const now = ctx.currentTime;

  try {
    playHarpPluck(ctx, bus, 659.25, now, 0.055, 0.9); // E5
    playHarpPluck(ctx, bus, 1046.5, now + 0.09, 0.05, 1.25); // C6
  } catch {
    // Ignore Web Audio policy errors
  }
}
