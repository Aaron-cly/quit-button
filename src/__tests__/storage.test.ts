import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultLocalState,
  getDefaultLastDay,
  getRepeatCallout,
  loadLocalState,
  recordLocalPress,
  saveLocalState,
} from '../lib/storage';

describe('localStorage repeat-visit escalation & helpers', () => {
  it('defaults smashMode to false and computes default last day as Today + 14 days', () => {
    const base = new Date(2026, 3, 17); // Apr 17, 2026
    expect(getDefaultLastDay(base)).toBe('May 1, 2026');
    expect(createDefaultLocalState(base).smashMode).toBe(false);
  });

  it('follows exact escalation priority rules (1 through 4)', () => {
    const day1 = new Date(2026, 3, 1);
    let state = createDefaultLocalState(day1);

    // Priority 4: hidden on clean first visit
    expect(getRepeatCallout(state, 0)).toBeNull();

    // Priority 3: 1+ impacts in a single session with escalating tiers
    state = recordLocalPress(state, day1);
    expect(getRepeatCallout(state, 1)).toEqual({
      tone: 'warn',
      message: '1 impact this session.',
    });
    expect(getRepeatCallout(state, 4)).toEqual({
      tone: 'warn',
      message: '4 impacts this session.',
    });
    expect(getRepeatCallout(state, 5)?.message).toBe(
      '5 impacts this session. Save some of that energy for the exit interview.',
    );
    expect(getRepeatCallout(state, 9)?.message).toBe(
      '9 impacts this session. Save some of that energy for the exit interview.',
    );
    expect(getRepeatCallout(state, 10)?.message).toBe(
      "10 impacts this session. That's one way to clear your desk.",
    );
    expect(getRepeatCallout(state, 19)?.message).toBe(
      "19 impacts this session. That's one way to clear your desk.",
    );
    expect(getRepeatCallout(state, 20)?.message).toBe(
      "20 impacts this session. IT doesn't cover this under normal wear and tear.",
    );
    expect(getRepeatCallout(state, 29)?.message).toBe(
      "29 impacts this session. IT doesn't cover this under normal wear and tear.",
    );
    expect(getRepeatCallout(state, 30)?.message).toBe(
      "30 impacts this session. The desk didn't schedule that 4 PM sync.",
    );
    expect(getRepeatCallout(state, 39)?.message).toBe(
      "39 impacts this session. The desk didn't schedule that 4 PM sync.",
    );
    expect(getRepeatCallout(state, 40)?.message).toBe(
      '40 impacts this session. The desk has officially resigned, too.',
    );
    expect(getRepeatCallout(state, 55)?.message).toBe(
      '55 impacts this session. The desk has officially resigned, too.',
    );
    expect(getRepeatCallout(state, 60)?.message).toBe(
      "60 impacts this session. Even the button's LED is asking for PTO.",
    );
    expect(getRepeatCallout(state, 100)?.message).toBe(
      '100 impacts this session. Facilities has condemned this floor.',
    );
    expect(getRepeatCallout(state, 150)?.message).toBe(
      "150 impacts this session. The button clocked out. You're slamming an auto-reply.",
    );
    expect(getRepeatCallout(state, 300)?.message).toBe(
      "300 impacts this session. Even the button couldn't stay in this org.",
    );

    // Priority 2: 2+ unique days pressed
    state = recordLocalPress(state, new Date(2026, 3, 2));
    const callout2 = getRepeatCallout(state, 5);
    expect(callout2?.message).toContain('Day 2 since Apr 1');

    // Priority 1: 5+ unique days pressed
    state = recordLocalPress(state, new Date(2026, 3, 3));
    state = recordLocalPress(state, new Date(2026, 3, 4));
    state = recordLocalPress(state, new Date(2026, 3, 5));
    const callout1 = getRepeatCallout(state, 1);
    expect(callout1?.message).toContain('5 different days since Apr 1');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ignores legacy hasSentEmail and sentTimestamp fields in stored payloads', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    vi.stubGlobal('window', { localStorage: mockStorage });

    const day1 = new Date(2026, 3, 1);
    const state = recordLocalPress(createDefaultLocalState(day1), day1);
    saveLocalState(state);

    const saved = JSON.parse(store.get('quit_button_v1') ?? '{}') as Record<string, unknown>;
    expect('hasSentEmail' in saved).toBe(false);
    expect('sentTimestamp' in saved).toBe(false);

    store.set(
      'quit_button_v1',
      JSON.stringify({
        ...saved,
        hasSentEmail: true,
        sentTimestamp: day1.getTime(),
      }),
    );

    const reloaded = loadLocalState(new Date(2026, 3, 2)) as unknown as Record<string, unknown>;
    expect('hasSentEmail' in reloaded).toBe(false);
    expect('sentTimestamp' in reloaded).toBe(false);
    expect(reloaded.pressDays).toEqual(['2026-04-01']);
    expect(reloaded.totalLocalPresses).toBe(1);
  });
});
