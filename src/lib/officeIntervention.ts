import { type Locale, getCanonicalLocaleUrl, getMessages } from '../i18n';
import { SHATTER_HITS } from './deskPhysics';

export const REASON_MODAL_HITS = SHATTER_HITS;
export const QUICK_SYNC_PING_HITS = 20;
export const AUTO_DRAFT_HITS = 40;
export const CHECK_IN_MODAL_HITS = 60;
export const SMASH_CHECK_IN_MODAL_HITS = 100;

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
  elapsedSec: number;
  slamsPerSec: string;
  culpritLabel: string;
  headline: string;
  subcopy: string;
  cardHeadline: string;
  cardFooterNote: string;
  shareText: string;
}

/**
 * Returns the hidden fake office ping for exact milestone counts.
 * Hits 1-19 stay silent so the tabletop shatter arc stays uninterrupted.
 */
export function getOfficePingForImpact(
  sessionImpacts: number,
  locale: Locale = 'en',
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
  const safeElapsedMs = Math.max(1000, input.elapsedMs);
  const elapsedSec = Math.round(safeElapsedMs / 1000);
  const rawRate = sessionImpacts / (safeElapsedMs / 1000);
  const slamsPerSec = rawRate >= 10 ? rawRate.toFixed(0) : rawRate.toFixed(1);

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

  const subcopy =
    desksDestroyed >= 2
      ? copy.subcopyMultiDesk(desksDestroyed)
      : input.smashMode
        ? copy.subcopySmash(sessionImpacts)
        : copy.subcopyDefault;

  const cardHeadline = copy.cardHeadline(sessionImpacts);
  const cardFooterNote =
    desksDestroyed >= 2 ? copy.cardFooterMultiDesk(desksDestroyed) : copy.cardFooterDefault;

  const shareText = copy.shareText(
    sessionImpacts,
    deskPhrase,
    culpritLabel,
    getCanonicalLocaleUrl(locale),
  );

  return {
    sessionImpacts,
    desksDestroyed,
    elapsedSec,
    slamsPerSec,
    culpritLabel,
    headline: copy.headline,
    subcopy,
    cardHeadline,
    cardFooterNote,
    shareText,
  };
}
