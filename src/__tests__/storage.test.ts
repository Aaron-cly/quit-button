import { describe, expect, it } from 'vitest';
import {
  createDefaultLocalState,
  getDefaultLastDay,
  getRepeatCallout,
  recordLocalPress,
  recordLocalSent,
} from '../lib/storage';

describe('localStorage repeat-visit escalation & helpers', () => {
  it('computes default last day as Today + 14 days', () => {
    const base = new Date(2026, 3, 17); // Apr 17, 2026
    expect(getDefaultLastDay(base)).toBe('May 1, 2026');
  });

  it('follows exact escalation priority rules (1 through 5)', () => {
    const day1 = new Date(2026, 3, 1);
    let state = createDefaultLocalState(day1);

    // Priority 5: hidden on clean first visit
    expect(getRepeatCallout(state, 0)).toBeNull();
    expect(getRepeatCallout(state, 3)).toBeNull();

    // Priority 4: 4+ impacts in a single session
    state = recordLocalPress(state, day1);
    const callout4 = getRepeatCallout(state, 4);
    expect(callout4?.tone).toBe('warn');
    expect(callout4?.message).toContain('4 impacts this session');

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
});
