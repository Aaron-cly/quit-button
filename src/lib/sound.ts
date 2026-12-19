import type { SpiceLevel } from '../types/protocol';

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore browsers blocking vibration
      }
    }
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + durationSec);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.006, durationSec * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + durationSec + 0.006);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.012);
  }

  /** Lift / re-latch acrylic guard: Triangle wave sweep 1600 -> 420 Hz (45ms) + vibrate(15) */
  playGuardToggle(opening: boolean): void {
    this.vibrate(15);
    if (opening) {
      this.playTone('triangle', 1600, 420, 0.045, 0.16);
      this.playTone('sine', 2400, 1200, 0.018, 0.05, 0.01);
    } else {
      this.playTone('triangle', 1400, 380, 0.045, 0.14);
    }
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.8);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playNoiseBurst(
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + durationSec);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.008, durationSec * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + durationSec + 0.01);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(startTime, Math.random() * 0.2, durationSec + 0.02);
    src.stop(startTime + durationSec + 0.025);
  }

  /**
   * Slam QUIT button with escalating desk impact acoustics:
   * - Hits 1-3: sub-thump + desk rattle + coffee slosh & ceramic mug clink
   * - Hits 4-9: escalating wood crack / splinter snaps
   * - Hit 10 (shatter): massive tabletop fracture crash + splinter cascade + ceramic break
   * - Hits >10: rubble thud + loose debris rattle + USB spark snap
   */
  playSlam(deskHits = 1, shatterThreshold = 10): void {
    const isShatterHit = deskHits === shatterThreshold;
    const isPostShatter = deskHits > shatterThreshold;
    const damageRatio = Math.min(1, Math.max(0, deskHits / shatterThreshold));

    if (isShatterHit) {
      this.vibrate([70, 25, 55, 20, 90]);
      // Deep structural collapse boom
      this.playTone('sine', 130, 24, 0.34, 0.48);
      this.playTone('triangle', 95, 28, 0.28, 0.28, 0.02);
      // Heavy wood split & splinter cascade
      this.playNoiseBurst('bandpass', 1100, 180, 1.4, 0.22, 0.36, 0);
      this.playNoiseBurst('bandpass', 2400, 420, 2.2, 0.14, 0.26, 0.045);
      this.playNoiseBurst('bandpass', 1800, 310, 1.8, 0.16, 0.22, 0.105);
      this.playNoiseBurst('lowpass', 620, 95, 0.9, 0.38, 0.26, 0.06);
      // Ceramic mug shatter + metallic clatter
      this.playTone('sine', 3420, 2150, 0.075, 0.11, 0.05);
      this.playTone('sine', 4280, 2800, 0.06, 0.09, 0.09);
      this.playTone('triangle', 2650, 1600, 0.08, 0.08, 0.13);
      // USB snap spark
      this.playNoiseBurst('highpass', 3600, 5200, 1.2, 0.055, 0.12, 0.16);
      return;
    }

    if (isPostShatter) {
      this.vibrate([28, 18, 20]);
      // Hollow rubble thud + shifting wood slabs + spark
      this.playTone('sine', 96, 30, 0.15, 0.34);
      this.playTone('square', 680, 160, 0.032, 0.11);
      this.playNoiseBurst('bandpass', 900, 240, 1.8, 0.11, 0.14, 0.02);
      this.playNoiseBurst('highpass', 3400, 4800, 1.4, 0.04, 0.07, 0.05);
      return;
    }

    // Standard escalating slam
    this.vibrate(deskHits >= 4 ? [42, 18, 25] : [35, 20, 15]);
    this.playTone('sine', 115 + damageRatio * 18, 36 - damageRatio * 8, 0.14 + damageRatio * 0.05, 0.36 + damageRatio * 0.06);
    this.playTone('square', 740, 180, 0.035, 0.12);

    // Desk item rattle & ceramic mug clink
    this.playNoiseBurst('bandpass', 1400, 620, 2.0, 0.065, 0.06 + damageRatio * 0.06, 0.02);
    if (deskHits <= 6) {
      // Mug clink on coaster / desk
      this.playTone('sine', 2180 - deskHits * 70, 1860, 0.042, 0.055, 0.025);
      // Coffee splash / slosh sweep
      this.playNoiseBurst('bandpass', 950, 380, 1.2, 0.09, 0.065, 0.03);
    }

    // Progressive wood cracking sounds from hit 4..9
    if (deskHits >= 4) {
      const crackIntensity = (deskHits - 3) / (shatterThreshold - 4);
      this.playNoiseBurst(
        'bandpass',
        1650 - crackIntensity * 500,
        280,
        2.6,
        0.08 + crackIntensity * 0.07,
        0.13 + crackIntensity * 0.16,
        0.015,
      );
      // Secondary splinter snap on heavy hits
      if (deskHits >= 6) {
        this.playNoiseBurst(
          'bandpass',
          2300,
          520,
          3.1,
          0.06 + crackIntensity * 0.05,
          0.11 + crackIntensity * 0.12,
          0.065,
        );
      }
    }
  }

  /** Crisp thump when swapping in a fresh intact desk */
  playDeskReset(): void {
    this.vibrate(15);
    this.playTone('triangle', 240, 480, 0.07, 0.12);
    this.playTone('sine', 520, 660, 0.08, 0.1, 0.05);
  }

  /** Toggle culprit chip: Sine detent click (860 Hz select / 540 Hz deselect, 25ms) */
  playChipToggle(selected: boolean): void {
    this.vibrate(10);
    this.playTone('sine', selected ? 860 : 540, 320, 0.025, 0.1);
  }

  /** Switch Spice Level (1–4): Pitch-stepped detent click (420 + level * 110 Hz, 25ms) */
  playSpiceSwitch(level: SpiceLevel): void {
    const startFreq = 420 + level * 110;
    this.playTone('sine', startFreq, Math.max(220, startFreq * 0.58), 0.025, 0.11);
  }

  /** Copy Text button: high detent click (920 Hz) */
  playCopyClick(): void {
    this.playTone('sine', 920, 560, 0.028, 0.1);
  }

  /** Hold "I ACTUALLY SENT IT" (1.5s): rising low-pass synth swell that aborts cleanly */
  startHoldSwell(durationMs = 1500): { stop: () => void } {
    const ctx = this.getContext();
    if (!ctx) return { stop: () => {} };

    const now = ctx.currentTime;
    const durSec = durationMs / 1000;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(330, now + durSec);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + durSec);
    filter.Q.setValueAtTime(2.4, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + durSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durSec + 0.06);

    let stopped = false;
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        try {
          const t = ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), t);
          gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
          osc.stop(t + 0.05);
        } catch {
          // Already stopped
        }
      },
    };
  }

  /** Ejection Confirmed: Warm dual-tone triangle chime (523.25 Hz C5 -> 783.99 Hz G5, 450ms) */
  playEjectionConfirmed(): void {
    this.vibrate([40, 40, 80]);
    this.playTone('triangle', 523.25, 523.25, 0.24, 0.18, 0);
    this.playTone('triangle', 783.99, 783.99, 0.36, 0.2, 0.1);
  }

  /** Desk-shatter reason prompt (10x milestone): dry, restrained two-note cue */
  playReasonPrompt(): void {
    this.vibrate([16, 28, 16]);
    this.playTone('triangle', 523.25, 493.88, 0.11, 0.09, 0);
    this.playTone('triangle', 392, 392, 0.16, 0.09, 0.095);
  }

  /** Fake Office Calendar / Chat Ping (20x milestone): crisp two-note notification pop */
  playOfficePing(): void {
    this.vibrate([18, 35, 18]);
    this.playTone('sine', 784, 784, 0.09, 0.13, 0);
    this.playTone('sine', 1046.5, 1046.5, 0.14, 0.14, 0.085);
  }

  /** Auto-Open Level 4 Unhinged Draft (40x milestone): decisive upward synth cue */
  playAutoDraftReveal(): void {
    this.vibrate([25, 30, 50]);
    this.playTone('triangle', 330, 330, 0.11, 0.14, 0);
    this.playTone('triangle', 440, 440, 0.11, 0.14, 0.075);
    this.playTone('triangle', 659.25, 659.25, 0.22, 0.16, 0.15);
  }

  /** 40x Phase 1: Red button cap shatters apart + coiled spring pops + envelope launches */
  playButtonBreakAndLaunch(): void {
    this.vibrate([45, 22, 35]);
    // Crisp acrylic dome fracture snap
    this.playNoiseBurst('bandpass', 2400, 620, 2.4, 0.11, 0.26, 0);
    this.playNoiseBurst('highpass', 3200, 5400, 1.3, 0.065, 0.14, 0.025);
    // Recessed brass spring pop / rebound
    this.playTone('triangle', 190, 560, 0.095, 0.16, 0.03);
    this.playTone('sine', 520, 340, 0.085, 0.09, 0.11);
    // Paper envelope upward whoosh out of socket
    this.playNoiseBurst('bandpass', 380, 1950, 1.5, 0.24, 0.15, 0.12);
  }

  /** 40x Phase 2: Vermilion wax seal cracks open + triangular flap swings back */
  playEnvelopeOpen(): void {
    this.vibrate(14);
    // Crisp wax seal snap
    this.playNoiseBurst('bandpass', 2200, 950, 3.0, 0.045, 0.14, 0);
    this.playTone('sine', 1120, 640, 0.04, 0.08, 0.01);
    // Soft stationery flap crease
    this.playNoiseBurst('bandpass', 920, 1680, 1.6, 0.12, 0.1, 0.055);
  }

  /** 40x Phase 3: Resignation letter glides out of pocket + decisive Level 4 reveal chord */
  playLetterEmerge(): void {
    // Crisp paper slide rustle
    this.playNoiseBurst('bandpass', 1150, 2600, 1.3, 0.18, 0.11, 0);
    // Layered signature upward synth cue
    this.playAutoDraftReveal();
  }

  /** Wellness Check-In Modal (60x milestone): dry deadpan two-tone alert chime */
  playCheckInChime(): void {
    this.vibrate([30, 45, 30]);
    this.playTone('triangle', 587.33, 587.33, 0.18, 0.15, 0);
    this.playTone('triangle', 440, 440, 0.28, 0.16, 0.14);
  }
}

export const soundEngine = new SoundEngine();
