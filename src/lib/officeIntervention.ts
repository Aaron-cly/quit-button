import { type Locale, getCanonicalLocaleUrl, getMessages } from '../i18n';
import { SHATTER_HITS } from './deskPhysics';

export const REASON_MODAL_HITS = SHATTER_HITS;
export const QUICK_SYNC_PING_HITS = 20;
export const AUTO_DRAFT_HITS = 40;
export const CHECK_IN_MODAL_HITS = 60;
export const OVERHEAT_SMOKE_HITS = 65;
export const COUNTER_OFFER_HITS = 100;
export const SMASH_CHECK_IN_MODAL_HITS = 100;
export const BUTTON_OOO_HITS = 150;
export const BUTTON_OOO_STEP_HITS = 50;
export const BUTTON_RESIGNED_HITS = 300;

export interface WallClockReading {
  hour: number;
  minute: number;
  isClockedOut: boolean;
}

export type PingUrgency = 'normal' | 'urgent';

export interface OfficePing {
  id: string;
  triggerHits: number;
  sender: string;
  initials: string;
  channel: string;
  timestamp: string;
  message: string;
  urgency: PingUrgency;
}

export interface CheckInReportInput {
  sessionImpacts: number;
  desksDestroyed: number;
  elapsedMs: number;
  culpritLabel: string | null;
  smashMode?: boolean;
  locale?: Locale;
}

export interface CheckInReport {
  sessionImpacts: number;
  desksDestroyed: number;
  elapsedMs: number;
  elapsedSec: number;
  finishTime: string;
  slamsPerSec: string;
  culpritLabel: string;
  headline: string;
  subcopy: string;
  cardHeadline: string;
  cardFooterNote: string;
  shareText: string;
}

/**
 * Formats smash mode elapsed time as `12.5s` under 1 minute, or `1:04.2` at 1 minute+.
 */
export function formatSmashElapsed(elapsedMs: number): string {
  const safeMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const tenths = Math.round(safeMs / 100);
  if (tenths < 600) {
    return `${(tenths / 10).toFixed(1)}s`;
  }
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const frac = tenths % 10;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${frac}`;
}

/**
 * Computes clicks-per-second formatted to 1 decimal place for Smash Mode.
 * While live (`isLive`), floors denominator at 1s so the opening click does not spike.
 */
export function formatSmashClickRate(
  impacts: number,
  elapsedMs: number,
  options?: { isLive?: boolean },
): string {
  if (!Number.isFinite(impacts) || impacts <= 0 || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return '0.0';
  }
  const minMs = options?.isLive ? 1000 : 100;
  const rate = impacts / (Math.max(minMs, elapsedMs) / 1000);
  return rate.toFixed(1);
}

/**
 * Advances the office wall clock subtly from 4:47 PM toward 5:00 PM as session impacts climb.
 */
export function getWallClockTime(sessionImpacts: number): WallClockReading {
  const hits = Number.isFinite(sessionImpacts) ? Math.max(0, Math.floor(sessionImpacts)) : 0;
  if (hits >= BUTTON_OOO_HITS) {
    return { hour: 5, minute: 0, isClockedOut: true };
  }
  if (hits >= COUNTER_OFFER_HITS) {
    return { hour: 4, minute: 58, isClockedOut: false };
  }
  if (hits >= CHECK_IN_MODAL_HITS) {
    return { hour: 4, minute: 52, isClockedOut: false };
  }
  if (hits >= QUICK_SYNC_PING_HITS) {
    return { hour: 4, minute: 48, isClockedOut: false };
  }
  return { hour: 4, minute: 47, isClockedOut: false };
}

/**
 * Computes the Out-of-Office return year once the button clocks out at 150x,
 * pushing the return date out by +1 year every +50 slams.
 */
export function getButtonOooReturnYear(
  sessionImpacts: number,
  baseYear = new Date().getFullYear(),
): number | null {
  const hits = Number.isFinite(sessionImpacts) ? Math.floor(sessionImpacts) : 0;
  if (hits < BUTTON_OOO_HITS) return null;
  const bumps = Math.floor((hits - BUTTON_OOO_HITS) / BUTTON_OOO_STEP_HITS);
  return baseYear + 1 + bumps;
}

export function isButtonOooPingHit(sessionImpacts: number): boolean {
  const hits = Number.isFinite(sessionImpacts) ? Math.floor(sessionImpacts) : 0;
  return (
    hits >= BUTTON_OOO_HITS &&
    hits < BUTTON_RESIGNED_HITS &&
    (hits - BUTTON_OOO_HITS) % BUTTON_OOO_STEP_HITS === 0
  );
}

/**
 * Returns the hidden fake office ping for exact milestone counts.
 * Hits 1-19 stay silent so the tabletop shatter arc stays uninterrupted.
 */
export function getOfficePingForImpact(
  sessionImpacts: number,
  locale: Locale = 'en',
  baseYear = new Date().getFullYear(),
): OfficePing | null {
  if (sessionImpacts === QUICK_SYNC_PING_HITS) {
    const ping = getMessages(locale).officePing;
    return {
      id: 'ping-20-quick-sync',
      triggerHits: QUICK_SYNC_PING_HITS,
      sender: ping.sender,
      initials: ping.initials,
      channel: ping.channel,
      timestamp: ping.timestamp,
      message: ping.message,
      urgency: 'normal',
    };
  }

  if (isButtonOooPingHit(sessionImpacts)) {
    const returnYear = getButtonOooReturnYear(sessionImpacts, baseYear) ?? baseYear + 1;
    const ooo = getMessages(locale).oooPing;
    return {
      id: `ping-ooo-${sessionImpacts}`,
      triggerHits: sessionImpacts,
      sender: ooo.sender,
      initials: ooo.initials,
      channel: ooo.channel,
      timestamp: ooo.timestamp,
      message: ooo.message(returnYear),
      urgency: 'urgent',
    };
  }

  return null;
}

/**
 * Builds the 60x deadpan wellness check-in dossier & shareable friend SOS card data.
 */
export function buildCheckInReport(input: CheckInReportInput): CheckInReport {
  const locale = input.locale ?? 'en';
  const copy = getMessages(locale).checkIn;

  const sessionImpacts = Math.max(1, Math.floor(input.sessionImpacts));
  const desksDestroyed = Math.max(0, Math.floor(input.desksDestroyed));
  const safeElapsedMs = input.smashMode
    ? Math.max(100, input.elapsedMs)
    : Math.max(1000, input.elapsedMs);
  const elapsedSec = Math.round(safeElapsedMs / 1000);
  const finishTime = formatSmashElapsed(safeElapsedMs);
  const rawRate = sessionImpacts / (safeElapsedMs / 1000);
  const slamsPerSec = input.smashMode
    ? formatSmashClickRate(sessionImpacts, safeElapsedMs)
    : rawRate >= 10
      ? rawRate.toFixed(0)
      : rawRate.toFixed(1);

  const culpritLabel =
    input.culpritLabel && input.culpritLabel.trim().length > 0
      ? input.culpritLabel.trim()
      : copy.unspecifiedBurnout;

  const deskPhrase =
    desksDestroyed === 0
      ? copy.deskPhraseZero
      : desksDestroyed === 1
        ? copy.deskPhraseOne
        : copy.deskPhraseMany(desksDestroyed);

  const subcopy = input.smashMode
    ? copy.subcopySmash(sessionImpacts)
    : desksDestroyed >= 2
      ? copy.subcopyMultiDesk(desksDestroyed)
      : copy.subcopyDefault;

  const cardHeadline = input.smashMode
    ? copy.cardHeadlineSmash(sessionImpacts, finishTime, slamsPerSec)
    : copy.cardHeadline(sessionImpacts);
  const cardFooterNote =
    desksDestroyed >= 2 ? copy.cardFooterMultiDesk(desksDestroyed) : copy.cardFooterDefault;

  const siteUrl = getCanonicalLocaleUrl(locale);
  const shareText = input.smashMode
    ? copy.shareTextSmash(sessionImpacts, finishTime, slamsPerSec, siteUrl)
    : copy.shareText(sessionImpacts, deskPhrase, culpritLabel, siteUrl);

  return {
    sessionImpacts,
    desksDestroyed,
    elapsedMs: safeElapsedMs,
    elapsedSec,
    finishTime,
    slamsPerSec,
    culpritLabel,
    headline: copy.headline,
    subcopy,
    cardHeadline,
    cardFooterNote,
    shareText,
  };
}
