import { SITE_URL } from '../config';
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

const QUICK_SYNC_PING: OfficePing = {
  id: 'ping-20-quick-sync',
  triggerHits: QUICK_SYNC_PING_HITS,
  sender: 'Karen · People Ops',
  initials: 'KP',
  channel: 'Calendar Invite',
  timestamp: '4:48 PM',
  message: 'Quick 15-min Sync (Mandatory) — Today, 4:48 PM. Please bring your badge.',
  urgency: 'normal',
};

/**
 * Returns the hidden fake office ping for exact milestone counts.
 * Hits 1-19 stay silent so the tabletop shatter arc stays uninterrupted.
 */
export function getOfficePingForImpact(sessionImpacts: number): OfficePing | null {
  if (sessionImpacts === QUICK_SYNC_PING_HITS) {
    return QUICK_SYNC_PING;
  }
  return null;
}

/**
 * Builds the 60x deadpan wellness check-in dossier & shareable friend SOS card data.
 */
export function buildCheckInReport(input: CheckInReportInput): CheckInReport {
  const sessionImpacts = Math.max(1, Math.floor(input.sessionImpacts));
  const desksDestroyed = Math.max(0, Math.floor(input.desksDestroyed));
  const safeElapsedMs = Math.max(1000, input.elapsedMs);
  const elapsedSec = Math.round(safeElapsedMs / 1000);
  const rawRate = sessionImpacts / (safeElapsedMs / 1000);
  const slamsPerSec = rawRate >= 10 ? rawRate.toFixed(0) : rawRate.toFixed(1);

  const culpritLabel =
    input.culpritLabel && input.culpritLabel.trim().length > 0
      ? input.culpritLabel.trim()
      : 'Unspecified burnout';

  const deskPhrase =
    desksDestroyed === 0
      ? 'desk somehow intact'
      : desksDestroyed === 1
        ? '1 desk shattered'
        : `${desksDestroyed} desks shattered`;

  const subcopy =
    desksDestroyed >= 2
      ? `You broke ${desksDestroyed} desks in one sitting. Close Slack, drink water, and send this card to a friend so they know to check on you.`
      : input.smashMode
        ? `${sessionImpacts} straight slams with zero interruptions is past catharsis. Send this card to a friend so they know to check on you.`
        : 'Sixty slams on a browser button is past catharsis. Send this card to a friend so they know to check on you.';

  const cardHeadline = `I just slammed The Quit Button ${sessionImpacts} times. Please check on me.`;
  const cardFooterNote =
    desksDestroyed >= 2
      ? `${desksDestroyed} desks gone. Coffee everywhere. Send help (or a job posting).`
      : 'Coffee spilled. Keycaps gone. Send coffee (or a job posting).';

  const shareText = `I just slammed The Quit Button ${sessionImpacts} times (${deskPhrase} · trigger: ${culpritLabel}). Please check on me. ${SITE_URL}`;

  return {
    sessionImpacts,
    desksDestroyed,
    elapsedSec,
    slamsPerSec,
    culpritLabel,
    headline: 'Bro, you should talk to someone.',
    subcopy,
    cardHeadline,
    cardFooterNote,
    shareText,
  };
}
