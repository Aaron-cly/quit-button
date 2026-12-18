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

  /** Slam QUIT button: 115 -> 36 Hz sine sub-thump (140ms) + 740 -> 180 Hz square snap (35ms) */
  playSlam(): void {
    this.vibrate([35, 20, 15]);
    this.playTone('sine', 115, 36, 0.14, 0.36);
    this.playTone('square', 740, 180, 0.035, 0.12);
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
}

export const soundEngine = new SoundEngine();
