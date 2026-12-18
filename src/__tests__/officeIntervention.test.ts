import { describe, expect, it } from 'vitest';
import {
  AUTO_DRAFT_HITS,
  CHECK_IN_MODAL_HITS,
  QUICK_SYNC_PING_HITS,
  buildCheckInReport,
  getOfficePingForImpact,
} from '../lib/officeIntervention';

describe('officeIntervention', () => {
  it('stays completely silent for hits 1-19 and non-milestone counts', () => {
    for (let hits = 0; hits < QUICK_SYNC_PING_HITS; hits += 1) {
      expect(getOfficePingForImpact(hits)).toBeNull();
    }
    expect(getOfficePingForImpact(21)).toBeNull();
    expect(getOfficePingForImpact(30)).toBeNull();
    expect(getOfficePingForImpact(AUTO_DRAFT_HITS)).toBeNull();
    expect(getOfficePingForImpact(CHECK_IN_MODAL_HITS)).toBeNull();
  });

  it('triggers the HR Quick Sync calendar ping at exactly 20 hits', () => {
    const ping = getOfficePingForImpact(QUICK_SYNC_PING_HITS);
    expect(ping).not.toBeNull();
    expect(ping?.triggerHits).toBe(20);
    expect(ping?.channel).toBe('Calendar Invite');
    expect(ping?.message).toContain('Quick 15-min Sync');
  });

  it('uses the expected milestone thresholds (20x, 40x, 60x)', () => {
    expect(QUICK_SYNC_PING_HITS).toBe(20);
    expect(AUTO_DRAFT_HITS).toBe(40);
    expect(CHECK_IN_MODAL_HITS).toBe(60);
  });

  it('builds a 60x check-in report with live stats, culprit fallback, and friend share text', () => {
    const report = buildCheckInReport({
      sessionImpacts: 60,
      desksDestroyed: 1,
      elapsedMs: 24_000,
      culpritLabel: null,
    });

    expect(report.headline).toBe('Bro, you should talk to someone.');
    expect(report.sessionImpacts).toBe(60);
    expect(report.desksDestroyed).toBe(1);
    expect(report.slamsPerSec).toBe('2.5');
    expect(report.culpritLabel).toBe('Unspecified burnout');
    expect(report.cardHeadline).toContain('60 times');
    expect(report.shareText).toContain('60 times');
    expect(report.shareText).toContain('1 desk shattered');
    expect(report.shareText).toContain('Unspecified burnout');
  });

  it('tailors copy when multiple desks were shattered and a culprit is selected', () => {
    const report = buildCheckInReport({
      sessionImpacts: 60,
      desksDestroyed: 3,
      elapsedMs: 5_000,
      culpritLabel: 'Pointless meeting',
    });

    expect(report.slamsPerSec).toBe('12');
    expect(report.culpritLabel).toBe('Pointless meeting');
    expect(report.subcopy).toContain('3 desks');
    expect(report.cardFooterNote).toContain('3 desks gone');
    expect(report.shareText).toContain('3 desks shattered');
    expect(report.shareText).toContain('Pointless meeting');
  });
});
