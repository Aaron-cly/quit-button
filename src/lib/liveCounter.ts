/**
 * Pure animation math and state transitions for live-incrementing telemetry counters.
 *
 * When a batched server tick arrives (e.g. +40 all-time presses from a 10s coalesced
 * broadcast), counters step smoothly from their current rendered value to the new total
 * instead of snapping in a single frame. Single +1 local clicks stay 0ms instant, and
 * mid-animation retargets preserve continuous fractional progress so rapid clicking
 * never stalls the roll.
 */

export const LIVE_COUNTER_MIN_DURATION_MS = 450;
export const LIVE_COUNTER_MAX_DURATION_MS = 4_500;
const LIVE_COUNTER_EASE_POWER = 1.6;

export interface LiveCounterState {
  /** Starting continuous value of the current animation segment */
  from: number;
  /** Target integer value of the current animation segment */
  to: number;
  /** Monotonic timestamp (ms) when the current segment began */
  startMs: number;
  /** Total duration (ms) of the current segment; 0 means settled */
  durationMs: number;
}

export interface LiveCounterSample {
  /** Integer value to render */
  value: number;
  /** Continuous progress value for seamless mid-flight retargeting */
  floatValue: number;
  /** Whether the segment has reached its target */
  done: boolean;
}

export interface RetargetOptions {
  reducedMotion?: boolean;
}

export interface RetargetResult {
  state: LiveCounterState;
  displayed: number;
  animating: boolean;
}

function normalizeCount(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.floor(raw));
}

export function createLiveCounterState(initialValue: number): LiveCounterState {
  const value = normalizeCount(initialValue);
  return {
    from: value,
    to: value,
    startMs: 0,
    durationMs: 0,
  };
}

/**
 * Scales animation duration with jump size so small batches tick cleanly
 * one-by-one (~85-250ms per increment) while large bursts finish well inside
 * the 10s coalescing window.
 */
export function computeLiveCounterDurationMs(delta: number): number {
  if (!Number.isFinite(delta) || delta <= 1) return 0;
  const scaled = Math.round(180 + Math.pow(delta, 0.78) * 185);
  return Math.min(
    LIVE_COUNTER_MAX_DURATION_MS,
    Math.max(LIVE_COUNTER_MIN_DURATION_MS, scaled),
  );
}

export function sampleLiveCounter(
  state: LiveCounterState,
  nowMs: number,
): LiveCounterSample {
  if (
    state.durationMs <= 0 ||
    state.to <= state.from ||
    nowMs >= state.startMs + state.durationMs
  ) {
    return { value: state.to, floatValue: state.to, done: true };
  }

  if (nowMs <= state.startMs) {
    return {
      value: Math.min(state.to, Math.floor(state.from)),
      floatValue: state.from,
      done: false,
    };
  }

  const t = Math.min(1, Math.max(0, (nowMs - state.startMs) / state.durationMs));
  const eased = 1 - Math.pow(1 - t, LIVE_COUNTER_EASE_POWER);
  const floatValue = state.from + (state.to - state.from) * eased;
  const value = Math.min(state.to, Math.floor(floatValue));

  return { value, floatValue, done: false };
}

export function bumpLiveCounter(
  state: LiveCounterState,
  delta: number,
  nowMs: number,
): RetargetResult {
  const safeDelta = Number.isFinite(delta) ? Math.max(0, Math.floor(delta)) : 0;
  const current = sampleLiveCounter(state, nowMs);

  if (safeDelta === 0) {
    return {
      state,
      displayed: current.value,
      animating: !current.done,
    };
  }

  if (current.done) {
    const nextVal = Math.max(0, state.to + safeDelta);
    return {
      state: { from: nextVal, to: nextVal, startMs: nowMs, durationMs: 0 },
      displayed: nextVal,
      animating: false,
    };
  }

  const shifted: LiveCounterState = {
    from: state.from + safeDelta,
    to: state.to + safeDelta,
    startMs: state.startMs,
    durationMs: state.durationMs,
  };
  const nextSample = sampleLiveCounter(shifted, nowMs);

  return {
    state: shifted,
    displayed: nextSample.value,
    animating: !nextSample.done,
  };
}

export function retargetLiveCounter(
  state: LiveCounterState,
  nextTarget: number,
  nowMs: number,
  options?: RetargetOptions,
): RetargetResult {
  const target = normalizeCount(nextTarget);
  const current = sampleLiveCounter(state, nowMs);

  // Snap immediately on reduced motion, no-op, or downward corrections (24h expiry / reset)
  if (options?.reducedMotion || target <= current.value) {
    return {
      state: { from: target, to: target, startMs: nowMs, durationMs: 0 },
      displayed: target,
      animating: false,
    };
  }

  // Keep already-running animation untouched if target did not change
  if (!current.done && target === state.to) {
    return {
      state,
      displayed: current.value,
      animating: true,
    };
  }

  // Preserve 0ms tactile responsiveness for single +1 presses when idle
  if (current.done && target - current.value === 1) {
    return {
      state: { from: target, to: target, startMs: nowMs, durationMs: 0 },
      displayed: target,
      animating: false,
    };
  }

  const remaining = target - current.floatValue;
  if (remaining <= 0.001) {
    return {
      state: { from: target, to: target, startMs: nowMs, durationMs: 0 },
      displayed: target,
      animating: false,
    };
  }

  const effectiveDelta = current.done ? remaining : Math.max(2, Math.ceil(remaining));
  const durationMs = computeLiveCounterDurationMs(effectiveDelta);

  if (durationMs <= 0) {
    return {
      state: { from: target, to: target, startMs: nowMs, durationMs: 0 },
      displayed: target,
      animating: false,
    };
  }

  return {
    state: {
      from: current.floatValue,
      to: target,
      startMs: nowMs,
      durationMs,
    },
    displayed: current.value,
    animating: true,
  };
}
