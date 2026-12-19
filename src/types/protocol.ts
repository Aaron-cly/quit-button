export type SpiceLevel = 1 | 2 | 3 | 4;

export type SignalMilestone =
  | 'desk-shattered'
  | 'button-broken'
  | 'rage-pressed-100'
  | 'button-resigned-300';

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

export const SPECIFIC_CULPRITS: readonly SpecificCulpritId[] = [
  'pointless-meeting',
  'micromanager',
  'meaningless-work',
  'were-a-family',
  'no-raise',
  'office-politics',
  'rto-mandate',
  'reorg-layoffs',
] as const;

export const VALID_CULPRITS: readonly CulpritId[] = ['general', ...SPECIFIC_CULPRITS] as const;

export const VALID_SPICE_LEVELS: readonly SpiceLevel[] = [1, 2, 3, 4] as const;

export const VALID_MILESTONES: readonly SignalMilestone[] = [
  'desk-shattered',
  'button-broken',
  'rage-pressed-100',
  'button-resigned-300',
] as const;

export const HEARTBEAT_PING = 'p';
export const HEARTBEAT_PONG = 'p';

const CULPRIT_SET = new Set<string>(VALID_CULPRITS);
const MILESTONE_SET = new Set<string>(VALID_MILESTONES);

export const CULPRIT_TO_INDEX: Record<SpecificCulpritId, number> = {
  'pointless-meeting': 0,
  micromanager: 1,
  'meaningless-work': 2,
  'were-a-family': 3,
  'no-raise': 4,
  'office-politics': 5,
  'rto-mandate': 6,
  'reorg-layoffs': 7,
};

export const MILESTONE_TO_INDEX: Record<SignalMilestone, number> = {
  'desk-shattered': 1,
  'button-broken': 2,
  'rage-pressed-100': 3,
  'button-resigned-300': 4,
};

export function isValidCulprit(value: unknown): value is CulpritId {
  return typeof value === 'string' && CULPRIT_SET.has(value);
}

export function normalizeCulprit(value: unknown): SpecificCulpritId | null {
  if (value === null || value === undefined) return null;
  if (isValidCulprit(value)) {
    return value === 'general' ? null : value;
  }
  return null;
}

export function isValidMilestone(value: unknown): value is SignalMilestone {
  return typeof value === 'string' && MILESTONE_SET.has(value);
}

export function encodeCulpritIndex(value: CulpritId | null | undefined): number {
  if (!value || value === 'general') return -1;
  return CULPRIT_TO_INDEX[value] ?? -1;
}

export function decodeCulpritIndex(value: unknown): SpecificCulpritId | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  if (value < 0 || value >= SPECIFIC_CULPRITS.length) return null;
  return SPECIFIC_CULPRITS[value];
}

export function encodeMilestoneIndex(value: SignalMilestone | null | undefined): number {
  if (!value) return 0;
  return MILESTONE_TO_INDEX[value] ?? 0;
}

export function decodeMilestoneIndex(value: unknown): SignalMilestone | null {
  if (value === 1) return 'desk-shattered';
  if (value === 2) return 'button-broken';
  if (value === 3) return 'rage-pressed-100';
  if (value === 4) return 'button-resigned-300';
  return null;
}

export function parseInboundCulprit(
  raw: unknown,
): { ok: true; value: SpecificCulpritId | null } | { ok: false } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) return { ok: false };
    if (raw === -1) return { ok: true, value: null };
    if (raw >= 0 && raw < SPECIFIC_CULPRITS.length) {
      return { ok: true, value: SPECIFIC_CULPRITS[raw] };
    }
    return { ok: false };
  }
  if (isValidCulprit(raw)) {
    return { ok: true, value: raw === 'general' ? null : raw };
  }
  return { ok: false };
}

export function parseInboundMilestone(
  raw: unknown,
): { ok: true; value: SignalMilestone | null } | { ok: false } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'number') {
    if (raw === 0) return { ok: true, value: null };
    if (raw === 1) return { ok: true, value: 'desk-shattered' };
    if (raw === 2) return { ok: true, value: 'button-broken' };
    if (raw === 3) return { ok: true, value: 'rage-pressed-100' };
    if (raw === 4) return { ok: true, value: 'button-resigned-300' };
    return { ok: false };
  }
  if (isValidMilestone(raw)) {
    return { ok: true, value: raw };
  }
  return { ok: false };
}

export function parseInboundHits(
  raw: unknown,
  options: { defaultValue: number; max: number },
): { ok: true; value: number } | { ok: false } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: options.defaultValue };
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1) {
    return { ok: false };
  }
  return { ok: true, value: Math.min(raw, options.max) };
}

export interface TickerEvent {
  id: string;
  kind: 'press';
  location: string;
  culprit: CulpritId | null;
  milestone?: SignalMilestone | null;
  ts: number; // Unix ms
  live?: boolean; // Client-side hint for newly arrived WS events
}

export interface InitStatePayload {
  type: 'init';
  wantToQuit24h: number;
  allTimePresses?: number;
  activeUsers: number | null; // Live connected WebSocket count (null below PRESENCE_THRESHOLD)
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
  topCulprits?: CulpritTally[];
}

export interface TickDeltaPayload {
  type: 'tick';
  wantToQuit24h?: number;
  allTimePresses?: number;
  activeUsers?: number | null;
  lastSignalAt?: number | null;
  events?: TickerEvent[];
  topCulprits?: CulpritTally[];
}

export type ServerMessage =
  | InitStatePayload
  | TickDeltaPayload
  | {
      type: 'event';
      event: TickerEvent;
      wantToQuit24h: number;
      activeUsers: number | null;
      lastSignalAt: number;
      topCulprits?: CulpritTally[];
    }
  | {
      type: 'presence';
      activeUsers: number | null;
      wantToQuit24h: number;
      lastSignalAt?: number | null;
      topCulprits?: CulpritTally[];
    }
  | {
      type: 'pong';
    };

export type ClientMessage =
  | { type: 'press'; culprit: CulpritId | null; milestone?: SignalMilestone | null; hits?: number }
  | { type: 'enrich'; culprit?: CulpritId | null; milestone?: SignalMilestone | null; hits?: number }
  | { type: 'ping' };

// Compact wire representations (v2)
export type WireEvent =
  | [id: string, location: string, culpritIdx: number, milestoneIdx: number]
  | [id: string, location: string, culpritIdx: number, milestoneIdx: number, ageSec: number];

export interface WireInitMessage {
  t: 'i';
  q: number;
  a?: number; // cumulative all-time accepted presses (omitted when 0)
  u?: number; // masked server-side below PRESENCE_THRESHOLD
  l?: number; // seconds since lastSignalAt (0 = just now)
  e: WireEvent[];
  c?: number[]; // 8-int array ordered by SPECIFIC_CULPRITS
}

export interface WireTickMessage {
  t: 'd';
  q?: number;
  a?: number;
  u?: number | null; // null clears online count when dropping below PRESENCE_THRESHOLD
  l?: number;
  e?: WireEvent[];
  c?: number[];
}

export type WireServerMessage = WireInitMessage | WireTickMessage;

export interface WireClientPressMessage {
  t: 'p';
  c?: number;
  m?: number;
  n?: number;
}

export interface WireClientEnrichMessage {
  t: 'e';
  c?: number;
  m?: number;
  n?: number;
}

export type WireClientMessage = WireClientPressMessage | WireClientEnrichMessage;

export function encodeCulpritCounts(tallies: readonly CulpritTally[]): number[] {
  const counts = new Array<number>(SPECIFIC_CULPRITS.length).fill(0);
  for (const item of tallies) {
    const idx = CULPRIT_TO_INDEX[item.culprit];
    if (idx !== undefined && item.count > 0) {
      counts[idx] = Math.floor(item.count);
    }
  }
  return counts;
}

export function hasNonZeroCulprits(counts: readonly number[]): boolean {
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) return true;
  }
  return false;
}

export function decodeCulpritCounts(raw: unknown): CulpritTally[] {
  if (!Array.isArray(raw)) return [];
  const tallies: CulpritTally[] = [];
  const len = Math.min(raw.length, SPECIFIC_CULPRITS.length);
  for (let i = 0; i < len; i++) {
    const count = Number(raw[i]);
    if (Number.isFinite(count) && count > 0) {
      tallies.push({
        culprit: SPECIFIC_CULPRITS[i],
        count: Math.floor(count),
      });
    }
  }
  tallies.sort((a, b) => b.count - a.count || a.culprit.localeCompare(b.culprit));
  return tallies;
}

export function encodeWireEvent(
  event: TickerEvent,
  nowMs: number,
  includeAge: boolean,
): WireEvent {
  const culpritIdx = encodeCulpritIndex(event.culprit);
  const milestoneIdx = encodeMilestoneIndex(event.milestone);
  if (includeAge) {
    const ageSec = Math.max(0, Math.round((nowMs - event.ts) / 1000));
    return [event.id, event.location, culpritIdx, milestoneIdx, ageSec];
  }
  return [event.id, event.location, culpritIdx, milestoneIdx];
}

export function decodeWireEvent(
  raw: unknown,
  nowMs: number,
  live: boolean,
): TickerEvent | null {
  if (!Array.isArray(raw) || raw.length < 4) return null;
  const [id, location, culpritIdx, milestoneIdx, ageSec] = raw;
  if (typeof id !== 'string' || typeof location !== 'string') return null;

  const culprit = decodeCulpritIndex(culpritIdx);
  const milestone = decodeMilestoneIndex(milestoneIdx);
  const parsedAge =
    typeof ageSec === 'number' && Number.isFinite(ageSec) && ageSec >= 0 ? ageSec : 0;
  const ts = Math.max(0, nowMs - parsedAge * 1000);

  return {
    id,
    kind: 'press',
    location,
    culprit,
    ...(milestone ? { milestone } : {}),
    ts,
    ...(live ? { live: true } : {}),
  };
}

export function encodeWireInit(
  params: {
    wantToQuit24h: number;
    allTimePresses?: number;
    activeUsers: number | null;
    lastSignalAt: number | null;
    recentEvents: readonly TickerEvent[];
    culpritCounts: readonly number[];
  },
  nowMs = Date.now(),
): WireInitMessage {
  const msg: WireInitMessage = {
    t: 'i',
    q: params.wantToQuit24h,
    e: params.recentEvents.map((ev) => encodeWireEvent(ev, nowMs, true)),
  };
  if (typeof params.allTimePresses === 'number' && params.allTimePresses > 0) {
    msg.a = Math.floor(params.allTimePresses);
  }
  if (params.activeUsers !== null) {
    msg.u = params.activeUsers;
  }
  if (params.lastSignalAt !== null) {
    msg.l = Math.max(0, Math.round((nowMs - params.lastSignalAt) / 1000));
  }
  if (hasNonZeroCulprits(params.culpritCounts)) {
    msg.c = [...params.culpritCounts];
  }
  return msg;
}

export function encodeClientPress(
  culprit?: CulpritId | null,
  milestone?: SignalMilestone | null,
  hits?: number,
): WireClientPressMessage {
  const msg: WireClientPressMessage = { t: 'p' };
  const cIdx = encodeCulpritIndex(culprit);
  if (cIdx >= 0) msg.c = cIdx;
  const mIdx = encodeMilestoneIndex(milestone);
  if (mIdx > 0) msg.m = mIdx;
  if (typeof hits === 'number' && Number.isFinite(hits) && Math.floor(hits) > 1) {
    msg.n = Math.floor(hits);
  }
  return msg;
}

export function encodeClientEnrich(
  culprit?: CulpritId | null,
  milestone?: SignalMilestone | null,
  hits?: number,
): WireClientEnrichMessage {
  const msg: WireClientEnrichMessage = { t: 'e' };
  const cIdx = encodeCulpritIndex(culprit);
  if (cIdx >= 0) msg.c = cIdx;
  const mIdx = encodeMilestoneIndex(milestone);
  if (mIdx > 0) msg.m = mIdx;
  if (typeof hits === 'number' && Number.isFinite(hits) && Math.floor(hits) >= 1) {
    msg.n = Math.floor(hits);
  }
  return msg;
}

export function decodeWireInit(raw: WireInitMessage, nowMs = Date.now()): InitStatePayload {
  const recentEvents: TickerEvent[] = [];
  if (Array.isArray(raw.e)) {
    for (const item of raw.e) {
      const decoded = decodeWireEvent(item, nowMs, false);
      if (decoded) recentEvents.push(decoded);
    }
  }
  const lastSignalAt =
    typeof raw.l === 'number' && Number.isFinite(raw.l) && raw.l >= 0
      ? Math.max(0, nowMs - raw.l * 1000)
      : null;

  const wantToQuit24h = Number(raw.q ?? 0);
  const decodedA =
    typeof raw.a === 'number' && Number.isFinite(raw.a) && raw.a >= 0 ? Math.floor(raw.a) : 0;

  return {
    type: 'init',
    wantToQuit24h,
    allTimePresses: Math.max(decodedA, wantToQuit24h),
    activeUsers: typeof raw.u === 'number' && raw.u > 0 ? raw.u : null,
    lastSignalAt,
    recentEvents,
    topCulprits: raw.c ? decodeCulpritCounts(raw.c) : [],
  };
}

export function decodeWireTick(raw: WireTickMessage, nowMs = Date.now()): TickDeltaPayload {
  const delta: TickDeltaPayload = { type: 'tick' };
  if (typeof raw.q === 'number') {
    delta.wantToQuit24h = raw.q;
  }
  if (typeof raw.a === 'number' && Number.isFinite(raw.a) && raw.a >= 0) {
    delta.allTimePresses = Math.floor(raw.a);
  }
  if (raw.u === null) {
    delta.activeUsers = null;
  } else if (typeof raw.u === 'number') {
    delta.activeUsers = raw.u > 0 ? raw.u : null;
  }
  if (typeof raw.l === 'number' && Number.isFinite(raw.l) && raw.l >= 0) {
    delta.lastSignalAt = Math.max(0, nowMs - raw.l * 1000);
  }
  if (Array.isArray(raw.e)) {
    const decodedEvents: TickerEvent[] = [];
    for (const item of raw.e) {
      const decoded = decodeWireEvent(item, nowMs, true);
      if (decoded) decodedEvents.push(decoded);
    }
    delta.events = decodedEvents;
  }
  if (Array.isArray(raw.c)) {
    delta.topCulprits = decodeCulpritCounts(raw.c);
  }
  return delta;
}

export function decodeServerFrame(raw: string, nowMs = Date.now()): ServerMessage | null {
  if (raw === HEARTBEAT_PONG) {
    return { type: 'pong' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return decodeServerObject(parsed, nowMs);
}

export function decodeServerObject(parsed: unknown, nowMs = Date.now()): ServerMessage | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.t === 'i') {
    return decodeWireInit(obj as unknown as WireInitMessage, nowMs);
  }
  if (obj.t === 'd') {
    return decodeWireTick(obj as unknown as WireTickMessage, nowMs);
  }

  // Legacy full JSON protocol fallback
  if (
    obj.type === 'init' ||
    obj.type === 'event' ||
    obj.type === 'presence' ||
    obj.type === 'pong'
  ) {
    return obj as unknown as ServerMessage;
  }
  return null;
}
