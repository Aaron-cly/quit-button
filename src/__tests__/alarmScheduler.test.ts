import { describe, expect, it } from 'vitest';
import { AlarmScheduler, type AlarmStorageAdapter } from '../../worker/alarmScheduler';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('AlarmScheduler concurrency & interleaving safety', () => {
  it('lets an urgent 500ms schedule win over an in-flight 10s getAlarm() without overwriting', async () => {
    const t0 = 1_700_000_000_000;
    const now = t0;
    const getDeferred = createDeferred<number | null>();
    const setCalls: number[] = [];

    const storage: AlarmStorageAdapter = {
      getAlarm: () => getDeferred.promise,
      setAlarm: async (ts) => {
        setCalls.push(ts);
      },
    };

    const scheduler = new AlarmScheduler(storage, () => now);

    // Hits-only 10s schedule starts first and suspends on getAlarm()
    const p10s = scheduler.schedule(t0 + 10_000, t0);
    // Urgent 500ms press arrives while getAlarm() is still pending
    const p500 = scheduler.schedule(t0 + 500, t0 + 1);

    getDeferred.resolve(null);
    await Promise.all([p10s, p500]);

    expect(setCalls).toEqual([t0 + 500]);
  });

  it('pulls the alarm forward in a follow-up pass when urgent schedule arrives mid-setAlarm()', async () => {
    const t0 = 1_700_000_000_000;
    const now = t0;
    const firstSetDeferred = createDeferred<void>();
    const setCalls: number[] = [];
    let currentAlarm: number | null = null;

    const storage: AlarmStorageAdapter = {
      getAlarm: async () => currentAlarm,
      setAlarm: async (ts) => {
        setCalls.push(ts);
        currentAlarm = ts;
        if (setCalls.length === 1) {
          await firstSetDeferred.promise;
        }
      },
    };

    const scheduler = new AlarmScheduler(storage, () => now);

    // First call resolves getAlarm() -> null and suspends inside setAlarm(t0 + 10_000)
    const p10s = scheduler.schedule(t0 + 10_000, t0);
    await Promise.resolve();
    await Promise.resolve();
    expect(setCalls).toEqual([t0 + 10_000]);

    // Urgent press arrives while setAlarm(t0 + 10_000) is in flight
    const p500 = scheduler.schedule(t0 + 500, t0 + 2);
    firstSetDeferred.resolve();
    await Promise.all([p10s, p500]);

    // Must pull alarm forward to t0 + 500 rather than leaving it at 10s
    expect(setCalls).toEqual([t0 + 10_000, t0 + 500]);
    expect(currentAlarm).toBe(t0 + 500);
  });

  it('prevents deadlock when onAlarmFired() interleaves mid-getAlarm() followed by a new press', async () => {
    let now = 1_700_000_000_000;
    const firstGetDeferred = createDeferred<number | null>();
    let getCount = 0;
    const setCalls: number[] = [];
    let currentAlarm: number | null = now + 50;

    const storage: AlarmStorageAdapter = {
      getAlarm: async () => {
        getCount += 1;
        if (getCount === 1) {
          return firstGetDeferred.promise;
        }
        return currentAlarm;
      },
      setAlarm: async (ts) => {
        setCalls.push(ts);
        currentAlarm = ts;
      },
    };

    const scheduler = new AlarmScheduler(storage, () => now);

    // Pre-alarm schedule suspends on getAlarm()
    const p1 = scheduler.schedule(now + 10_000, now);

    // Alarm fires before getAlarm() resolves (storage clears the fired alarm)
    now += 60;
    currentAlarm = null;
    scheduler.onAlarmFired();

    // A brand-new press arrives right after alarm() ran
    const p2 = scheduler.schedule(now + 500, now);

    // Stale getAlarm() from before alarm() resolves with the old past timestamp!
    firstGetDeferred.resolve(1_700_000_000_050);
    await Promise.all([p1, p2]);

    // Stale past timestamp must NOT be cached; the post-alarm press MUST schedule at now + 500
    expect(setCalls).toEqual([now + 500]);
    expect(currentAlarm).toBe(now + 500);

    // Subsequent presses after another alarm fire also continue to schedule cleanly
    now += 600;
    currentAlarm = null;
    scheduler.onAlarmFired();
    await scheduler.schedule(now + 500, now);
    expect(setCalls).toEqual([1_700_000_000_560, now + 500]);
  });

  it('never caches an already-due/past alarm returned by getAlarm()', async () => {
    const now = 1_700_000_000_000;
    const setCalls: number[] = [];

    const storage: AlarmStorageAdapter = {
      getAlarm: async () => now - 10, // past/due alarm
      setAlarm: async (ts) => {
        setCalls.push(ts);
      },
    };

    const scheduler = new AlarmScheduler(storage, () => now);
    await scheduler.schedule(now + 500, now);

    expect(setCalls).toEqual([now + 500]);
  });
});
