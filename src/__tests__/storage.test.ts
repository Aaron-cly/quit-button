import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultLocalState,
  getDefaultLastDay,
  getRepeatCallout,
  loadLocalState,
  recordLocalPress,
  recordLocalSent,
  saveLocalState,
} from '../lib/storage';

describe('localStorage repeat-visit escalation & helpers', () => {
  it('defaults smashMode to false and computes default last day as Today + 14 days', () => {
    const base = new Date(2026, 3, 17); // Apr 17, 2026
    expect(getDefaultLastDay(base)).toBe('May 1, 2026');
    expect(createDefaultLocalState(base).smashMode).toBe(false);
  });

  it('follows exact escalation priority rules (1 through 5)', () => {
    const day1 = new Date(2026, 3, 1);
    let state = createDefaultLocalState(day1);

    // Priority 5: hidden on clean first visit
    expect(getRepeatCallout(state, 0)).toBeNull();

    // Priority 4: 1+ impacts in a single session with escalating tiers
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

    // Priority 3: 2+ unique days pressed
    state = recordLocalPress(state, new Date(2026, 3, 2));
    const callout3 = getRepeatCallout(state, 5);
    expect(callout3?.message).toContain('Day 2 since Apr 1');

    // Priority 2: 5+ unique days pressed
    state = recordLocalPress(state, new Date(2026, 3, 3));
    state = recordLocalPress(state, new Date(2026, 3, 4));
    state = recordLocalPress(state, new Date(2026, 3, 5));
    const callout2 = getRepeatCallout(state, 1);
    expect(callout2?.message).toContain('5 different days since Apr 1');

    // Priority 1: hasSentEmail overrides all
    state = recordLocalSent(state, new Date(2026, 3, 5));
    const callout1 = getRepeatCallout(state, 10);
    expect(callout1?.tone).toBe('good');
    expect(callout1?.message).toBe('Departure logged. Welcome to the other side.');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resets hasSentEmail and sentTimestamp on refresh while keeping other local state', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    vi.stubGlobal('window', { localStorage: mockStorage });

    const day1 = new Date(2026, 3, 1);
    let state = recordLocalPress(createDefaultLocalState(day1), day1);
    state = recordLocalSent(state, day1);
    saveLocalState(state);

    const saved = JSON.parse(store.get('quit_button_v1') ?? '{}') as Record<string, unknown>;
    expect('hasSentEmail' in saved).toBe(false);
    expect('sentTimestamp' in saved).toBe(false);

    // Even if an older stored payload already contains hasSentEmail: true, refresh resets it
    store.set(
      'quit_button_v1',
      JSON.stringify({
        ...saved,
        hasSentEmail: true,
        sentTimestamp: day1.getTime(),
      }),
    );

    const reloaded = loadLocalState(new Date(2026, 3, 2));
    expect(reloaded.hasSentEmail).toBe(false);
    expect(reloaded.sentTimestamp).toBeUndefined();
    expect(reloaded.pressDays).toEqual(['2026-04-01']);
    expect(reloaded.totalLocalPresses).toBe(1);
  });
});
