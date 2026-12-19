import { describe, expect, it } from 'vitest';
import { SHATTER_HITS } from '../lib/deskPhysics';
import {
  AUTO_DRAFT_HITS,
  CHECK_IN_MODAL_HITS,
  QUICK_SYNC_PING_HITS,
  REASON_MODAL_HITS,
  SMASH_CHECK_IN_MODAL_HITS,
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
    expect(ping?.sender).toBe('Karen · HR');
    expect(ping?.initials).toBe('KH');
    expect(ping?.channel).toBe('Calendar Invite');
    expect(ping?.message).toContain('Quick 15-min Sync');
  });

  it('uses the expected milestone thresholds (10x shatter reason, 20x, 40x, 60x, 100x smash)', () => {
    expect(REASON_MODAL_HITS).toBe(SHATTER_HITS);
    expect(REASON_MODAL_HITS).toBe(10);
    expect(getOfficePingForImpact(REASON_MODAL_HITS)).toBeNull();
    expect(QUICK_SYNC_PING_HITS).toBe(20);
    expect(AUTO_DRAFT_HITS).toBe(40);
    expect(CHECK_IN_MODAL_HITS).toBe(60);
    expect(SMASH_CHECK_IN_MODAL_HITS).toBe(100);
    expect(getOfficePingForImpact(SMASH_CHECK_IN_MODAL_HITS)).toBeNull();
  });

  it('builds a 100x Smash Mode check-in report copy when smashMode is enabled', () => {
    const report = buildCheckInReport({
      sessionImpacts: SMASH_CHECK_IN_MODAL_HITS,
      desksDestroyed: 1,
      elapsedMs: 12_500,
      culpritLabel: 'Pointless meeting',
      smashMode: true,
    });

    expect(report.sessionImpacts).toBe(100);
    expect(report.slamsPerSec).toBe('8.0');
    expect(report.subcopy).toContain('100 straight slams');
    expect(report.cardHeadline).toContain('100 times');
    expect(report.shareText).toContain('100 times');
    expect(report.shareText).toContain('1 desk shattered');
    expect(report.shareText).toContain('Pointless meeting');
    expect(report.shareText).toContain('https://iquit.click/en/');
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
    expect(report.shareText).toContain('https://iquit.click/en/');
  });
});
