export type SpiceLevel = 1 | 2 | 3 | 4;

export type SignalMilestone = 'desk-shattered' | 'button-broken';

export type CulpritId =
  | 'general'
  | 'pointless-meeting'
  | 'micromanager'
  | 'meaningless-work'
  | 'were-a-family'
  | 'no-raise'
  | 'office-politics'
  | 'rto-mandate'
  | 'reorg-layoffs';

export type SpecificCulpritId = Exclude<CulpritId, 'general'>;

export interface CulpritTally {
  culprit: SpecificCulpritId;
  count: number;
}

export const VALID_CULPRITS: readonly CulpritId[] = [
  'general',
  'pointless-meeting',
  'micromanager',
  'meaningless-work',
  'were-a-family',
  'no-raise',
  'office-politics',
  'rto-mandate',
  'reorg-layoffs',
] as const;

export const VALID_SPICE_LEVELS: readonly SpiceLevel[] = [1, 2, 3, 4] as const;

export const VALID_MILESTONES: readonly SignalMilestone[] = [
  'desk-shattered',
  'button-broken',
] as const;

const CULPRIT_SET = new Set<string>(VALID_CULPRITS);
const SPICE_SET = new Set<number>(VALID_SPICE_LEVELS);
const MILESTONE_SET = new Set<string>(VALID_MILESTONES);

export function isValidCulprit(value: unknown): value is CulpritId {
  return typeof value === 'string' && CULPRIT_SET.has(value);
}

export function normalizeCulprit(value: unknown): CulpritId | null {
  if (value === null || value === undefined) return null;
  if (isValidCulprit(value)) {
    return value === 'general' ? null : value;
  }
  return null;
}

export function isValidSpiceLevel(value: unknown): value is SpiceLevel {
  return typeof value === 'number' && Number.isInteger(value) && SPICE_SET.has(value);
}

export function isValidMilestone(value: unknown): value is SignalMilestone {
  return typeof value === 'string' && MILESTONE_SET.has(value);
}

export interface TickerEvent {
  id: string;
  kind: 'press' | 'sent';
  location: string;
  culprit: CulpritId | null;
  milestone?: SignalMilestone | null;
  spice?: SpiceLevel;
  ts: number; // Unix ms
  live?: boolean; // Client-side hint for newly arrived WS events
}

export interface InitStatePayload {
  type: 'init';
  wantToQuit24h: number;
  actuallySentAllTime: number;
  activeUsers: number | null; // Enforced server-side: null when < 15
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
  topCulprits?: CulpritTally[];
}

export type ServerMessage =
  | InitStatePayload
  | {
      type: 'event';
      event: TickerEvent;
      wantToQuit24h: number;
      actuallySentAllTime: number;
      activeUsers: number | null;
      lastSignalAt: number;
      topCulprits?: CulpritTally[];
    }
  | {
      type: 'presence';
      activeUsers: number | null;
      wantToQuit24h: number;
      actuallySentAllTime?: number;
      lastSignalAt?: number | null;
      topCulprits?: CulpritTally[];
    }
  | {
      type: 'pong';
    };

export type ClientMessage =
  | { type: 'press'; culprit: CulpritId | null }
  | { type: 'enrich'; culprit?: CulpritId | null; milestone?: SignalMilestone | null }
  | { type: 'sent'; culprit: CulpritId | null; spice: SpiceLevel }
  | { type: 'ping' };
