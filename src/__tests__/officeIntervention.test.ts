import { describe, expect, it } from 'vitest';
import { SHATTER_HITS } from '../lib/deskPhysics';
import {
  AUTO_DRAFT_HITS,
  BUTTON_OOO_HITS,
  BUTTON_RESIGNED_HITS,
  CHECK_IN_MODAL_HITS,
  COUNTER_OFFER_HITS,
  OVERHEAT_SMOKE_HITS,
  QUICK_SYNC_PING_HITS,
  REASON_MODAL_HITS,
  SMASH_CHECK_IN_MODAL_HITS,
  buildCheckInReport,
  formatSmashClickRate,
  formatSmashElapsed,
  getButtonOooReturnYear,
  getOfficePingForImpact,
  getWallClockTime,
  isButtonOooPingHit,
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
    expect(OVERHEAT_SMOKE_HITS).toBe(65);
    expect(COUNTER_OFFER_HITS).toBe(100);
    expect(SMASH_CHECK_IN_MODAL_HITS).toBe(100);
    expect(BUTTON_OOO_HITS).toBe(150);
    expect(BUTTON_RESIGNED_HITS).toBe(300);
    expect(getOfficePingForImpact(SMASH_CHECK_IN_MODAL_HITS)).toBeNull();
  });

  it('advances the office wall clock from 4:47 to 5:00 across milestones', () => {
    expect(getWallClockTime(0)).toEqual({ hour: 4, minute: 47, isClockedOut: false });
    expect(getWallClockTime(19)).toEqual({ hour: 4, minute: 47, isClockedOut: false });
    expect(getWallClockTime(20)).toEqual({ hour: 4, minute: 48, isClockedOut: false });
    expect(getWallClockTime(59)).toEqual({ hour: 4, minute: 48, isClockedOut: false });
    expect(getWallClockTime(60)).toEqual({ hour: 4, minute: 52, isClockedOut: false });
    expect(getWallClockTime(99)).toEqual({ hour: 4, minute: 52, isClockedOut: false });
    expect(getWallClockTime(100)).toEqual({ hour: 4, minute: 58, isClockedOut: false });
    expect(getWallClockTime(149)).toEqual({ hour: 4, minute: 58, isClockedOut: false });
    expect(getWallClockTime(150)).toEqual({ hour: 5, minute: 0, isClockedOut: true });
    expect(getWallClockTime(220)).toEqual({ hour: 5, minute: 0, isClockedOut: true });
  });

  it('activates Button OOO auto-reply at 150x and bumps return year every +50 slams', () => {
    expect(getButtonOooReturnYear(149, 2026)).toBeNull();
    expect(getButtonOooReturnYear(150, 2026)).toBe(2027);
    expect(getButtonOooReturnYear(199, 2026)).toBe(2027);
    expect(getButtonOooReturnYear(200, 2026)).toBe(2028);
    expect(getButtonOooReturnYear(250, 2026)).toBe(2029);

    expect(isButtonOooPingHit(149)).toBe(false);
    expect(isButtonOooPingHit(150)).toBe(true);
    expect(isButtonOooPingHit(151)).toBe(false);
    expect(isButtonOooPingHit(200)).toBe(true);
    expect(isButtonOooPingHit(250)).toBe(true);
    // Once the button resigns at 300x, OOO pings stop firing
    expect(isButtonOooPingHit(300)).toBe(false);
    expect(isButtonOooPingHit(350)).toBe(false);
    expect(getOfficePingForImpact(300, 'en', 2026)).toBeNull();

    expect(getOfficePingForImpact(149, 'en', 2026)).toBeNull();
    const ooo150 = getOfficePingForImpact(150, 'en', 2026);
    expect(ooo150).toMatchObject({
      id: 'ping-ooo-150',
      triggerHits: 150,
      sender: 'The Quit Button',
      initials: 'QB',
      urgency: 'urgent',
    });
    expect(ooo150?.message).toContain('2027');

    const ooo200 = getOfficePingForImpact(200, 'en', 2026);
    expect(ooo200?.id).toBe('ping-ooo-200');
    expect(ooo200?.message).toContain('2028');
  });

  it('formats smash elapsed time and click rate accurately', () => {
    expect(formatSmashElapsed(0)).toBe('0.0s');
    expect(formatSmashElapsed(-50)).toBe('0.0s');
    expect(formatSmashElapsed(12_500)).toBe('12.5s');
    expect(formatSmashElapsed(59_960)).toBe('1:00.0');
    expect(formatSmashElapsed(74_230)).toBe('1:14.2');

    expect(formatSmashClickRate(0, 5_000)).toBe('0.0');
    expect(formatSmashClickRate(1, 50, { isLive: true })).toBe('1.0');
    expect(formatSmashClickRate(100, 12_500)).toBe('8.0');
    expect(formatSmashClickRate(100, 9_600)).toBe('10.4');
  });

  it('builds a 100x Smash Mode report with finishing time and overall click rate', () => {
    const report = buildCheckInReport({
      sessionImpacts: SMASH_CHECK_IN_MODAL_HITS,
      desksDestroyed: 2,
      elapsedMs: 12_500,
      culpritLabel: 'Pointless meeting',
      smashMode: true,
    });

    expect(report.sessionImpacts).toBe(100);
    expect(report.finishTime).toBe('12.5s');
    expect(report.slamsPerSec).toBe('8.0');
    expect(report.subcopy).toContain('100 straight slams');
    expect(report.cardHeadline).toBe('100 clicks in 12.5s (8.0 / sec)');
    expect(report.shareText).toContain('12.5s');
    expect(report.shareText).toContain('8.0 / sec');
    expect(report.shareText).not.toContain('Pointless meeting');
    expect(report.shareText).not.toContain('desks shattered');
    expect(report.shareText).toContain('https://iquit.click/en/');
  });

  it('keeps 1 decimal place for fast Smash Mode overall click rates', () => {
    const report = buildCheckInReport({
      sessionImpacts: SMASH_CHECK_IN_MODAL_HITS,
      desksDestroyed: 1,
      elapsedMs: 9_600,
      culpritLabel: null,
      smashMode: true,
    });

    expect(report.finishTime).toBe('9.6s');
    expect(report.slamsPerSec).toBe('10.4');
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
