import { describe, expect, it } from 'vitest';
import {
  LIVE_COUNTER_MAX_DURATION_MS,
  LIVE_COUNTER_MIN_DURATION_MS,
  bumpLiveCounter,
  computeLiveCounterDurationMs,
  createLiveCounterState,
  retargetLiveCounter,
  sampleLiveCounter,
} from '../lib/liveCounter';

describe('liveCounter', () => {
  it('computes 0ms for <= 1 and scales smoothly up to max cap', () => {
    expect(computeLiveCounterDurationMs(0)).toBe(0);
    expect(computeLiveCounterDurationMs(1)).toBe(0);
    expect(computeLiveCounterDurationMs(-5)).toBe(0);

    const d2 = computeLiveCounterDurationMs(2);
    const d10 = computeLiveCounterDurationMs(10);
    const d40 = computeLiveCounterDurationMs(40);
    const d500 = computeLiveCounterDurationMs(500);

    expect(d2).toBeGreaterThanOrEqual(LIVE_COUNTER_MIN_DURATION_MS);
    expect(d10).toBeGreaterThan(d2);
    expect(d40).toBeGreaterThan(d10);
    expect(d40).toBeLessThan(LIVE_COUNTER_MAX_DURATION_MS);
    expect(d500).toBe(LIVE_COUNTER_MAX_DURATION_MS);
  });

  it('snaps immediately on idle +1 press for 0ms tactile responsiveness', () => {
    const initial = createLiveCounterState(150);
    const next = retargetLiveCounter(initial, 151, 1000);

    expect(next.animating).toBe(false);
    expect(next.displayed).toBe(151);
    expect(sampleLiveCounter(next.state, 1000)).toEqual({
      value: 151,
      floatValue: 151,
      done: true,
    });
  });

  it('increments monotonically from current count to batched server total', () => {
    const initial = createLiveCounterState(100);
    const started = retargetLiveCounter(initial, 140, 1000);

    expect(started.animating).toBe(true);
    expect(started.displayed).toBe(100);
    expect(started.state.durationMs).toBeGreaterThan(2000);

    let prev = 100;
    const seen = new Set<number>([100]);
    for (let t = 1000; t <= 1000 + started.state.durationMs + 50; t += 16) {
      const sample = sampleLiveCounter(started.state, t);
      expect(sample.value).toBeGreaterThanOrEqual(prev);
      expect(sample.value).toBeLessThanOrEqual(140);
      seen.add(sample.value);
      prev = sample.value;
    }

    // Should hit the exact server total and step through intermediate integers
    expect(prev).toBe(140);
    expect(seen.size).toBe(41); // every integer 100..140 visited at 60fps
    expect(sampleLiveCounter(started.state, 1000 + started.state.durationMs).done).toBe(true);
  });

  it('preserves fractional progress on rapid mid-animation retargets without stalling', () => {
    let state = retargetLiveCounter(createLiveCounterState(100), 140, 1000).state;
    let target = 140;
    let maxSeen = 100;

    // Simulate rapid clicks every 25ms while a remote batch is still rolling in
    for (let i = 1; i <= 12; i += 1) {
      target += 1;
      const now = 1000 + i * 25;
      const res = retargetLiveCounter(state, target, now);
      expect(res.animating).toBe(true);
      expect(res.displayed).toBeGreaterThanOrEqual(maxSeen);
      maxSeen = Math.max(maxSeen, res.displayed);
      state = res.state;
    }

    // Counter must keep climbing during rapid retargets (not stuck at 100)
    expect(maxSeen).toBeGreaterThan(102);

    // And must land cleanly on the final target once the segment finishes
    const finalSample = sampleLiveCounter(state, state.startMs + state.durationMs);
    expect(finalSample.value).toBe(152);
    expect(finalSample.done).toBe(true);
  });

  it('snaps immediately on downward correction (rolling 24h expiry or reset)', () => {
    const started = retargetLiveCounter(createLiveCounterState(50), 90, 1000);
    const mid = sampleLiveCounter(started.state, 1500);
    expect(mid.value).toBeGreaterThan(50);

    const reset = retargetLiveCounter(started.state, 12, 1500);
    expect(reset.animating).toBe(false);
    expect(reset.displayed).toBe(12);
    expect(sampleLiveCounter(reset.state, 1500).value).toBe(12);
  });

  it('snaps immediately when reducedMotion is enabled', () => {
    const initial = createLiveCounterState(100);
    const res = retargetLiveCounter(initial, 160, 1000, { reducedMotion: true });

    expect(res.animating).toBe(false);
    expect(res.displayed).toBe(160);
  });

  it('bumpLiveCounter gives instant 0ms +1 when idle', () => {
    const initial = createLiveCounterState(100);
    const res = bumpLiveCounter(initial, 1, 1000);

    expect(res.animating).toBe(false);
    expect(res.displayed).toBe(101);
    expect(res.state).toEqual({
      from: 101,
      to: 101,
      startMs: 1000,
      durationMs: 0,
    });
  });

  it('bumpLiveCounter shifts an active remote roll by +1 immediately without altering startMs or durationMs', () => {
    const started = retargetLiveCounter(createLiveCounterState(100), 130, 1000);
    const { startMs, durationMs } = started.state;
    expect(started.animating).toBe(true);

    // Mid-flight at t = 1500ms
    const beforeClick = sampleLiveCounter(started.state, 1500);
    let state = started.state;

    // Local user taps 5 times during the remote roll
    let expectedDisplayed = beforeClick.value;
    for (let i = 1; i <= 5; i++) {
      const bumped = bumpLiveCounter(state, 1, 1500);
      expectedDisplayed += 1;
      expect(bumped.animating).toBe(true);
      expect(bumped.displayed).toBe(expectedDisplayed);
      expect(bumped.state.startMs).toBe(startMs);
      expect(bumped.state.durationMs).toBe(durationMs);
      expect(bumped.state.to).toBe(130 + i);
      state = bumped.state;
    }

    // Subsequent retarget to the exact new target (135) is a pure no-op preserving the curve
    const noOp = retargetLiveCounter(state, 135, 1500);
    expect(noOp.state).toEqual(state);

    // Remote roll lands cleanly at 135 at the original startMs + durationMs
    const finalSample = sampleLiveCounter(state, startMs + durationMs);
    expect(finalSample.value).toBe(135);
    expect(finalSample.done).toBe(true);
  });

  it('handles simultaneous local bump and downward correction by snapping safely without overshoot', () => {
    const started = retargetLiveCounter(createLiveCounterState(100), 130, 1000);
    const bumped = bumpLiveCounter(started.state, 1, 1500);
    expect(bumped.state.to).toBe(131);

    // Server sends a downward correction (e.g. 24h expiry / reset) in the same tick
    const corrected = retargetLiveCounter(bumped.state, 12, 1500);
    expect(corrected.animating).toBe(false);
    expect(corrected.displayed).toBe(12);
    expect(sampleLiveCounter(corrected.state, 1500).value).toBe(12);
  });
});
